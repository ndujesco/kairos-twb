/**
 * Design-critique screenshots. Signs in as a seeded persona, opens each route in
 * headless Chrome at the given sizes and colour schemes, and writes PNGs to
 * .shots/ (git-ignored) so every redesign pass can be looked at, not guessed.
 *
 *   node scripts/shoot.mjs --as ugo --routes /,/wallet --sizes 1280x900,390x844 --themes light,dark
 *
 * Options
 *   --base     site origin (default http://localhost:3100)
 *   --as       persona handle to sign in as, password "password"; "guest" for none
 *   --routes   comma-separated paths
 *   --sizes    comma-separated WIDTHxHEIGHT (default 1280x900,390x844)
 *   --themes   light, dark or both (default light)
 *   --full     capture the full page height instead of the viewport
 *   --wait     extra milliseconds after load (default 900)
 *   --out      output folder (default .shots)
 *   --eval     JavaScript to run after load, before the capture (e.g. open a dialog)
 *   --tag      extra word for the file name
 */
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  const v = process.argv[i + 1];
  return v && !v.startsWith("--") ? v : true;
};

const BASE = arg("base", "http://localhost:3100");
const AS = arg("as", "ugo");
const ROUTES = String(arg("routes", "/")).split(",");
const SIZES = String(arg("sizes", "1280x900,390x844")).split(",").map((s) => s.split("x").map(Number));
const THEMES = String(arg("themes", "light")).split(",");
const FULL = arg("full", false) === true;
const WAIT = Number(arg("wait", 900));
const OUT = String(arg("out", ".shots"));
const EVAL = arg("eval", "");
const TAG = arg("tag", "");
const CHROME =
  process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PORT = 9333 + Math.floor(Math.random() * 400);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function login() {
  if (AS === "guest") return null;
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ handle: AS, password: "password" }),
  });
  const cookie = res.headers.get("set-cookie") || "";
  const m = cookie.match(/kairos_uid=([^;]+)/);
  if (!m) throw new Error(`Could not sign in as @${AS} (HTTP ${res.status})`);
  return m[1];
}

async function main() {
  const uid = await login();
  mkdirSync(OUT, { recursive: true });
  const profile = mkdtempSync(path.join(tmpdir(), "kairos-shoot-"));
  const chrome = spawn(CHROME, [
    "--headless=new",
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${profile}`,
    "--no-first-run",
    "--no-default-browser-check",
    "--hide-scrollbars",
    "--force-color-profile=srgb",
    "about:blank",
  ], { stdio: "ignore" });

  let version;
  for (let i = 0; i < 50; i++) {
    try {
      version = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
      break;
    } catch {
      await sleep(150);
    }
  }
  if (!version) throw new Error("Chrome did not start");

  const ws = new WebSocket(version.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener("open", r, { once: true }));
  let seq = 0;
  const pending = new Map();
  const listeners = new Set();
  ws.addEventListener("message", (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    } else {
      for (const l of listeners) l(msg);
    }
  });
  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const id = ++seq;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params, sessionId }));
    });

  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  const s = (m, p) => send(m, p, sessionId);
  await s("Page.enable");
  await s("Network.enable");
  if (uid) {
    await s("Network.setCookie", { name: "kairos_uid", value: uid, url: BASE, path: "/" });
  }

  const loaded = () =>
    new Promise((resolve) => {
      const l = (msg) => {
        if (msg.sessionId === sessionId && msg.method === "Page.loadEventFired") {
          listeners.delete(l);
          resolve();
        }
      };
      listeners.add(l);
      setTimeout(() => { listeners.delete(l); resolve(); }, 20000);
    });

  for (const theme of THEMES) {
    await s("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-color-scheme", value: theme }],
    });
    for (const [w, h] of SIZES) {
      const mobile = w < 640;
      await s("Emulation.setDeviceMetricsOverride", {
        width: w, height: h, deviceScaleFactor: mobile ? 2 : 1, mobile,
      });
      for (const route of ROUTES) {
        const done = loaded();
        await s("Page.navigate", { url: BASE + route });
        await done;
        await sleep(WAIT);
        if (EVAL) {
          await s("Runtime.evaluate", { expression: String(EVAL), awaitPromise: true });
          await sleep(700);
        }
        let clip;
        if (FULL) {
          const { cssContentSize } = await s("Page.getLayoutMetrics");
          const height = Math.min(Math.ceil(cssContentSize.height), 6000);
          clip = { x: 0, y: 0, width: w, height, scale: 1 };
        }
        const { data } = await s("Page.captureScreenshot", {
          format: "png",
          captureBeyondViewport: FULL,
          ...(clip ? { clip } : {}),
        });
        const name = `${route.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "") || "home"}${TAG ? `--${TAG}` : ""}--${AS}--${w}x${h}--${theme}.png`;
        writeFileSync(path.join(OUT, name), Buffer.from(data, "base64"));
        console.log(path.join(OUT, name));
      }
    }
  }
  ws.close();
  chrome.kill();
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
