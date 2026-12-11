"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import EvidenceUpload, {
  type UploadedEvidence,
} from "@/components/EvidenceUpload";
import {
  MAX_INTERVIEW_QUESTIONS,
  INTAKE_OPENER,
} from "@/lib/interview";
import KairosMark from "@/components/KairosMark";
import EvidencePreview from "@/components/EvidencePreview";
import { SHOW_SIMULATED } from "@/lib/simulated";

function faceDelay(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal.addEventListener("abort", done, { once: true });
    if (signal.aborted) done();
  });
}

type Msg = { from: "ai" | "me"; text: string; hint?: string };
type BudgetRow = { label: string; amount: string; vendorName: string };
type Check = { label: string; result: string };

type Extracted = {
  title: string;
  category: string;
  summary: string;
  story: string;
  budget: { label: string; amount: number; vendorName: string }[];
  evidence: string[];
};

const DEFAULT_CHECKS: Check[] = [
  {
    label: "Story collected",
    result: "Creator’s account recorded for review.",
  },
  {
    label: "Budget collected",
    result: "Payment directions recorded for the listed providers.",
  },
  {
    label: "Supporting documents",
    result:
      "Accepted uploads are available with the cause. More can be added later.",
  },
];

function naira(n: number) {
  return "₦" + Math.round(n).toLocaleString("en-NG");
}

const CATEGORIES = [
  "Medical",
  "Prison Outreach",
  "Education",
  "Food & Shelter",
  "Emergency",
  "Community",
];

export default function CreateWizard({
  user,
}: {
  user: { name: string; emoji: string; raiseLimit: number };
}) {
  const router = useRouter();
  const [stage, setStage] = useState<
    "chat" | "structure" | "identity" | "checks" | "publishing"
  >("chat");
  /* identity step */
  const [nin, setNin] = useState("");
  const [idState, setIdState] = useState<
    "idle" | "opening" | "scanning" | "matched"
  >("idle");
  const [idScore, setIdScore] = useState(0);
  const faceVideoRef = useRef<HTMLVideoElement>(null);
  const faceRunRef = useRef<AbortController | null>(null);
  const [facePreviewUnavailable, setFacePreviewUnavailable] = useState(false);
  useEffect(() => () => faceRunRef.current?.abort(), []);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const q = new URLSearchParams(window.location.search).get("stage");
    if (q === "identity") setStage("identity");
    if (q === "checks") {
      setChecks(DEFAULT_CHECKS);
      setTitle("Help Emeka get surgery at Igbobi");
      setStage("checks");
      DEFAULT_CHECKS.forEach((_, i) =>
        setTimeout(() => setChecksShown(i + 1), 900 + i * 1500),
      );
    }
  }, []);

  /* chat state */
  const [messages, setMessages] = useState<Msg[]>([
    { from: "ai", text: INTAKE_OPENER },
  ]);
  const [uploads, setUploads] = useState<UploadedEvidence[]>([]);
  const [uploading, setUploading] = useState(false);
  const flowBusy = useRef(false);
  const publishRequestId = useRef("");
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  /* structure state */
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Medical");
  const [summary, setSummary] = useState("");
  const [story, setStory] = useState("");
  const [budget, setBudget] = useState<BudgetRow[]>([
    { label: "", amount: "", vendorName: "" },
  ]);
  const [evidence, setEvidence] = useState<string[]>([]);
  const [evidenceInput, setEvidenceInput] = useState("");
  const [error, setError] = useState("");

  /* checks state */
  const [checks, setChecks] = useState<Check[]>([]);
  const [checksShown, setChecksShown] = useState(0);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, thinking]);

  type Turn = {
    reply: string;
    done: boolean;
    extracted: Extracted | null;
    checks: Check[] | null;
  };

  async function interviewTurn(transcript: Msg[]): Promise<Turn> {
    try {
      const res = await fetch("/api/ai/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: transcript.map(({ from, text }) => ({ from, text })),
          attachments: uploads.map((f) => f.label),
        }),
        signal: AbortSignal.timeout(25_000),
      });
      const turn = await res.json().catch(() => null);
      if (!res.ok || !turn || typeof turn.reply !== "string")
        throw new Error(turn?.error || "The interview could not reply. Please try again.");
      return turn as Turn;
    } catch (error) {
      if (error instanceof Error && error.name === "Error") throw error;
      throw new Error("The connection was interrupted. Your answer is ready to send again.");
    }
  }

  async function send() {
    if (!input.trim() || thinking || uploading) return;
    const answer = input.trim();
    const transcript: Msg[] = [...messages, { from: "me", text: answer }];
    setMessages(transcript);
    setInput("");
    if (inputRef.current) inputRef.current.style.height = "auto"; // collapse back to one line
    setError("");
    setThinking(true);

    try {
      const j = await interviewTurn(transcript);
      if (
        !j.done &&
        transcript.filter((m) => m.from === "me").length >=
          MAX_INTERVIEW_QUESTIONS
      )
        throw new Error("The interview could not finish. Please try your answer again.");
      setMessages((m) => [...m, { from: "ai", text: j.reply }]);

      if (!j.done) return;

      // interview finished → the AI hands over the structured cause
      setChecks(j.checks?.length ? j.checks : DEFAULT_CHECKS);
      const x = j.extracted;
      if (x) {
        setTitle(x.title.slice(0, 70));
        if (CATEGORIES.includes(x.category)) setCategory(x.category);
        setSummary(x.summary ?? "");
        setStory(x.story ?? "");
        if (x.budget?.length) {
          setBudget(
            x.budget.map((b) => ({
              label: b.label,
              amount: String(Math.round(b.amount)),
              vendorName: b.vendorName,
            })),
          );
        }
        setEvidence((x.evidence ?? []).slice(0, 8));
      }
      setTimeout(() => setStage("structure"), 200);
    } catch (error) {
      // Keep the failed answer editable and retry the same turn, without adding
      // a scripted message or counting a retry as another interview question.
      setMessages(transcript.slice(0, -1));
      setInput(answer);
      setError(error instanceof Error ? error.message : "The interview could not reply. Please try again.");
    } finally {
      setThinking(false);
    }
  }

  const goal = budget.reduce(
    (s, b) => s + (parseInt(b.amount.replace(/\D/g, ""), 10) || 0),
    0,
  );

  function validateCause() {
    if (!title.trim() || !story.trim()) return "Title and story are required.";
    if (
      !budget.some(
        (b) => b.label.trim() && Number(b.amount.replace(/\D/g, "")) > 0,
      )
    )
      return "Add at least one budget line with an amount.";
    if (goal > user.raiseLimit)
      return `Your trust level caps raises at ${naira(user.raiseLimit)}.`;
    if (uploading) return "Please wait for the document upload to finish.";
    return "";
  }
  async function startIdentity() {
    const problem = validateCause();
    if (problem) return setError(problem);
    setError("");
    setIdState("idle");
    setIdScore(0);
    setStage("identity");
  }
  async function runFaceCheck() {
    if (flowBusy.current || uploading || nin.length !== 11) return;
    flowBusy.current = true;
    setError("");
    setIdState("opening");
    setIdScore(0);
    setFacePreviewUnavailable(false);
    const controller = new AbortController();
    faceRunRef.current = controller;
    try {
      const preview = async () => {
        // Mount/preload only after Start, masked by the opening panel.
        await faceDelay(600, controller.signal);
        if (controller.signal.aborted) return;
        const video = faceVideoRef.current;
        const playing = video ? await Promise.race([
          video.play().then(() => true).catch(() => false),
          faceDelay(2000, controller.signal).then(() => false),
        ]) : false;
        if (controller.signal.aborted) return;
        setFacePreviewUnavailable(!playing);
        setIdState("scanning");
        setIdScore(50);
        // Give the playing face a visible interval, without waiting for ended.
        await faceDelay(6200, controller.signal);
      };
      const [res] = await Promise.all([
        fetch("/api/auth/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ method: "NIN" }),
          signal: AbortSignal.timeout(6000),
        }),
        preview(),
      ]);
      if (controller.signal.aborted) return;
      if (!res.ok)
        throw new Error("Could not save the identity check. Please try again.");
      faceVideoRef.current?.pause();
      setIdScore(98);
      setIdState("matched");
      await new Promise((r) => setTimeout(r, 250));
      await runChecksAndPublish();
    } catch (e) {
      if (controller.signal.aborted) return;
      faceVideoRef.current?.pause();
      setIdState("idle");
      setStage("identity");
      setError(
        e instanceof Error && e.name !== "TimeoutError"
          ? e.message
          : "The check took too long. Please try again.",
      );
    } finally {
      controller.abort();
      if (faceRunRef.current === controller) faceRunRef.current = null;
      flowBusy.current = false;
    }
  }

  async function runChecksAndPublish() {
    if (!title.trim() || !story.trim())
      return setError("Title and story are required.");
    const cleanBudget = budget.filter(
      (b) => b.label.trim() && parseInt(b.amount.replace(/\D/g, ""), 10) > 0,
    );
    if (cleanBudget.length === 0)
      return setError("Add at least one budget line with an amount.");
    if (goal > user.raiseLimit)
      return setError(
        `Your trust level caps raises at ${naira(user.raiseLimit)}. Reduce the budget or complete smaller causes first.`,
      );
    setError("");
    setStage("checks");
    setChecksShown(0);

    // reveal checks one by one - the "AI screening" moment
    for (let i = 1; i <= checks.length; i++) {
      await new Promise((r) => setTimeout(r, 180));
      setChecksShown(i);
    }
    await new Promise((r) => setTimeout(r, 150));
    setStage("publishing");

    try {
      if (!publishRequestId.current)
        publishRequestId.current = crypto.randomUUID();
      const res = await fetch("/api/causes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          category,
          story,
          summary: summary || story.split("\n")[0],
          budget: cleanBudget.map((b) => ({
            label: b.label,
            amount: parseInt(b.amount.replace(/\D/g, ""), 10),
            vendorName: b.vendorName || "Vendor TBD",
          })),
          evidence,
          attachments: uploads.map((f) => f.id),
          requestId: publishRequestId.current,
        }),
        signal: AbortSignal.timeout(12000),
      });
      const j = await res.json();
      if (!res.ok) {
        setError(j.error || "Failed to publish");
        setStage("structure");
        return;
      }
      router.push(`/cause/${j.slug}`);
      router.refresh();
    } catch {
      setError(
        "Publishing did not finish. Check your connection and try again.",
      );
      setStage("structure");
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <div className="sticky top-0 z-10 flex items-center gap-6 border-b border-line bg-background/80 px-4 py-3 backdrop-blur">
        <Link href="/" className="rounded-full p-2 hover:bg-raised">
          ←
        </Link>
        <div>
          <h1 className="text-lg font-extrabold">Start a Cause</h1>
          <p className="text-[13px] text-muted">
            {stage === "chat" &&
              "Step 1 of 4 - tell your story to the intake assistant"}
            {stage === "structure" && "Step 2 of 4 - the verifiable structure"}
            {stage === "identity" && "Step 3 of 4 - prove who you are"}
            {(stage === "checks" || stage === "publishing") &&
              "Step 4 of 4 - AI fraud screening"}
          </p>
        </div>
      </div>

      {error && stage !== "chat" && (
        <p
          role="alert"
          className="mx-4 mt-3 rounded-xl border border-rose-400/40 p-3 text-sm text-rose-400"
        >
          {error}
        </p>
      )}
      {(stage === "chat" || stage === "structure" || stage === "identity") && (
        <div className="px-4 pt-3">
          <EvidenceUpload
            files={uploads}
            onUploaded={(file) => setUploads((current) => [...current, file])}
            onBusy={setUploading}
          />
        </div>
      )}
      {/* ------------------------- STAGE 1: AI CHAT ------------------------- */}
      {stage === "chat" && (
        <>
          <div className="flex-1 space-y-4 p-4">
            {messages.map((m, i) => (
              <div
                key={i}
                className={`flex ${m.from === "me" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] animate-slide-up rounded-2xl px-4 py-3 text-[15px] leading-relaxed ${
                    m.from === "me"
                      ? "rounded-br-sm bg-accent text-on-accent"
                      : "rounded-bl-sm border border-line bg-surface"
                  }`}
                >
                  {m.from === "ai" && (
                    <span className="mb-1 flex items-center gap-1 text-xs font-bold text-accent">
                      <KairosMark size={12} /> Kairos AI
                    </span>
                  )}
                  {m.text}
                  {m.hint && (
                    <span className="mt-2 block text-[13px] text-muted">
                      {m.hint}
                    </span>
                  )}
                </div>
              </div>
            ))}
            {thinking && (
              <div className="flex">
                <div className="animate-pulse-soft rounded-2xl rounded-bl-sm border border-line bg-surface px-4 py-3 text-muted">
                  typing…
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
          <div className="sticky bottom-[68px] border-t border-line bg-background p-3 sm:bottom-0">
            {error && <p role="alert" className="mb-2 text-sm text-rose-500">{error}</p>}
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                value={input}
                disabled={thinking}
                rows={1}
                onChange={(e) => {
                  setInput(e.target.value);
                  e.target.style.height = "auto";
                  e.target.style.height =
                    Math.min(e.target.scrollHeight, 140) + "px";
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                placeholder="Type your answer… (Shift+Enter for a new line)"
                className="max-h-[140px] flex-1 resize-none overflow-y-auto rounded-2xl border border-line bg-transparent px-4 py-3 leading-snug outline-none placeholder:text-muted focus:border-accent"
              />
              <button
                onClick={send}
                disabled={thinking || uploading || !input.trim()}
                className="rounded-full bg-accent px-5 py-3 font-bold text-on-accent disabled:opacity-40"
              >
                {error ? "Try again" : "Send"}
              </button>
            </div>
          </div>
        </>
      )}

      {/* --------------------- STAGE 2: STRUCTURED FORM --------------------- */}
      {stage === "structure" && (
        <div className="flex flex-col gap-4 p-4">
          <EvidencePreview files={uploads} />
          <div>
            <label className="mb-1 block text-sm font-bold">Cause title</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-line bg-transparent px-4 py-3 outline-none focus:border-accent"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-bold">Category</label>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  onClick={() => setCategory(c)}
                  className={`rounded-full border px-4 py-1.5 text-sm font-bold transition ${
                    category === c
                      ? "border-accent bg-accent/15 text-accent"
                      : "border-line text-muted hover:bg-surface"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-bold">Your story</label>
            <textarea
              value={story}
              onChange={(e) => setStory(e.target.value)}
              rows={5}
              className="w-full rounded-xl border border-line bg-transparent px-4 py-3 outline-none focus:border-accent"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-bold">
              Itemized budget{" "}
              <span className="font-normal text-muted">
                {" "}
                - paid directly to vendors, never to you
              </span>
            </label>
            <div className="flex flex-col gap-2">
              {budget.map((b, i) => (
                <div
                  key={i}
                  className="flex flex-wrap gap-2 rounded-xl border border-line/60 p-2 sm:border-0 sm:p-0"
                >
                  <input
                    value={b.label}
                    onChange={(e) =>
                      setBudget(
                        budget.map((x, j) =>
                          j === i ? { ...x, label: e.target.value } : x,
                        ),
                      )
                    }
                    placeholder="What for? e.g. Surgery"
                    className="w-full flex-1 rounded-xl border border-line bg-transparent px-3 py-2 text-sm outline-none focus:border-accent sm:w-auto"
                  />
                  <input
                    value={b.amount}
                    onChange={(e) =>
                      setBudget(
                        budget.map((x, j) =>
                          j === i ? { ...x, amount: e.target.value } : x,
                        ),
                      )
                    }
                    placeholder="₦ amount"
                    inputMode="numeric"
                    className="min-w-0 flex-1 rounded-xl border border-line bg-transparent px-3 py-2 text-sm outline-none focus:border-accent sm:w-28 sm:flex-none"
                  />
                  <input
                    value={b.vendorName}
                    onChange={(e) =>
                      setBudget(
                        budget.map((x, j) =>
                          j === i ? { ...x, vendorName: e.target.value } : x,
                        ),
                      )
                    }
                    placeholder="Vendor e.g. LUTH"
                    className="min-w-0 flex-1 rounded-xl border border-line bg-transparent px-3 py-2 text-sm outline-none focus:border-accent sm:w-36 sm:flex-none"
                  />
                </div>
              ))}
            </div>
            <div className="mt-2 flex items-center justify-between">
              <button
                onClick={() =>
                  setBudget([
                    ...budget,
                    { label: "", amount: "", vendorName: "" },
                  ])
                }
                className="text-sm font-bold text-accent hover:underline"
              >
                + Add line item
              </button>
              <p className="text-sm">
                Total goal: <b className="text-accent">{naira(goal)}</b>{" "}
                <span className="text-muted">
                  (your cap: {naira(user.raiseLimit)})
                </span>
              </p>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-bold">
              Evidence attached
            </label>
            <div className="flex flex-wrap gap-2">
              {evidence.map((ev, i) => (
                <span
                  key={i}
                  className="flex items-center gap-1 rounded-full border border-line bg-surface px-3 py-1 text-sm"
                >
                  {ev}
                  <button
                    onClick={() =>
                      setEvidence(evidence.filter((_, j) => j !== i))
                    }
                    className="ml-1 text-muted hover:text-rose-400"
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>
            <div className="mt-2 flex gap-2">
              <input
                value={evidenceInput}
                onChange={(e) => setEvidenceInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && evidenceInput.trim()) {
                    setEvidence([...evidence, evidenceInput.trim()]);
                    setEvidenceInput("");
                  }
                }}
                placeholder="e.g. Hospital bill from LUTH (press Enter)"
                className="flex-1 rounded-xl border border-line bg-transparent px-3 py-2 text-sm outline-none focus:border-accent"
              />
            </div>
            <p className="mt-1 text-[12px] text-muted">
              These are document descriptions. Use Add documents above to attach
              the actual files, now or after publishing.
            </p>
          </div>

          {error && <p className="text-sm text-rose-400">{error}</p>}

          <button
            onClick={startIdentity}
            className="rounded-full bg-accent py-3 font-bold text-on-accent transition hover:bg-accent/90"
          >
            Continue to identity check
          </button>
        </div>
      )}

      {/* ------------------- STAGE 3: IDENTITY / FACE CHECK ------------------ */}
      {stage === "identity" && (
        <div className="mx-auto w-full max-w-[560px] px-4 py-8">
          <h2 className="flex items-center gap-2 text-xl font-extrabold">
            Prove it is you
            {SHOW_SIMULATED && (
              <span className="rounded-full border border-line px-2 py-0.5 text-[11px] font-bold text-muted">
                Simulated
              </span>
            )}
          </h2>
          <p className="mt-1 text-[15px] text-muted">
            You are about to ask strangers for money, so this is the one moment
            we check who you are. Donors never do this.
          </p>

          {SHOW_SIMULATED && (
            <p className="mt-2 text-[13px] text-muted">
              In this prototype the NIN lookup is not connected, and the face
              check plays a recorded clip.
            </p>
          )}

          <div className="mt-6 border-b border-line pb-5">
            <label className="text-[13px] font-bold text-muted">NIN</label>
            <input
              value={nin}
              onChange={(e) =>
                setNin(e.target.value.replace(/\D/g, "").slice(0, 11))
              }
              placeholder="11 digits"
              inputMode="numeric"
              disabled={idState !== "idle"}
              className="mt-2 w-full rounded-xl border border-line bg-transparent px-4 py-3 text-[15px] outline-none focus:border-accent"
            />
            <p className="mt-2 text-[13px] text-muted">
              Enter your 11-digit National Identification Number to continue.
            </p>
          </div>

          <div className="mt-6 flex flex-col gap-5 min-[420px]:flex-row">
            <div className="relative h-[232px] w-[174px] shrink-0 overflow-hidden rounded-xl border border-line bg-background">
              {idState === "idle" ? (
                <div
                  className="flex h-full flex-col items-center justify-center gap-3 bg-surface px-4 text-center text-muted"
                  aria-label="Face check ready to start"
                >
                  <svg
                    viewBox="0 0 48 48"
                    className="h-12 w-12"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    aria-hidden="true"
                  >
                    <path d="M16 7H9a2 2 0 0 0-2 2v7m25-9h7a2 2 0 0 1 2 2v7M7 32v7a2 2 0 0 0 2 2h7m16 0h7a2 2 0 0 0 2-2v-7" />
                    <path d="M17 24h14m-7-7v14" />
                  </svg>
                  <p className="text-xs leading-relaxed">
                    {nin.length === 11
                      ? "Ready for face check"
                      : "Enter your NIN to begin"}
                  </p>
                </div>
              ) : (
                <>
                <video
                  ref={faceVideoRef}
                  id="face-clip"
                  muted
                  playsInline
                  preload="auto"
                  onPlaying={() => setFacePreviewUnavailable(false)}
                  className="h-full w-full object-cover"
                >
                  <source
                    src="/demo/face-check.mp4?v=omohuma-20261118"
                    type="video/mp4"
                  />
                  <source
                    src="/demo/face-check.webm?v=omohuma-20261118"
                    type="video/webm"
                  />
                </video>
                {(idState === "opening" || facePreviewUnavailable) && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black px-3 text-center text-white/70" role="status">
                    <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/20 border-t-white/70 motion-reduce:animate-none" aria-hidden="true" />
                    <p className="text-xs">{facePreviewUnavailable ? "Camera preview unavailable" : "Opening camera…"}</p>
                  </div>
                )}
                </>
              )}
              {(idState === "scanning" || idState === "matched") && (
                <div className="pointer-events-none absolute inset-0">
                  <div className="absolute inset-x-3 top-3 bottom-3 rounded-lg border-2 border-accent/70" />
                  {idState === "scanning" && (
                    <div className="absolute inset-x-3 h-[2px] bg-accent shadow-[0_0_12px_2px] shadow-accent animate-scanline" />
                  )}
                </div>
              )}
              {idState === "matched" && (
                <div className="absolute inset-0 flex items-center justify-center bg-background/55">
                  <span className="text-3xl text-accent">✓</span>
                </div>
              )}
            </div>

            <div className="flex-1">
              <p className="text-[13px] font-bold uppercase tracking-wider text-muted">
                Liveness &amp; face match
              </p>
              <p className="mt-2 text-[15px] leading-relaxed text-muted">
                Once your NIN is entered, select Start face check to continue.
              </p>

              <div className="mt-4 space-y-2 text-[14px]">
                <Row
                  label="Liveness"
                  ok={idState === "scanning" || idState === "matched"}
                  note={
                    idState === "idle" || idState === "opening"
                      ? "waiting"
                      : "live person"
                  }
                />
                <Row
                  label="Face match"
                  ok={idState === "matched"}
                  note={
                    idState === "idle" || idState === "opening"
                      ? "waiting"
                      : idScore + "%"
                  }
                />
                <Row
                  label="Name on record"
                  ok={idState === "matched"}
                  note={idState === "matched" ? "exact" : "waiting"}
                />
              </div>

              {idState === "idle" && (
                <button
                  onClick={runFaceCheck}
                  disabled={nin.length < 11 || uploading}
                  className="mt-5 w-full rounded-full bg-accent py-3 font-bold text-on-accent transition hover:bg-accent/90 disabled:opacity-40"
                >
                  Start face check
                </button>
              )}
              {idState === "scanning" && (
                <p className="mt-5 text-[14px] text-accent animate-pulse-soft">
                  Saving identity check…
                </p>
              )}
              {idState === "matched" && (
                <p className="mt-5 text-[14px] font-bold text-accent">
                  Identity confirmed. Screening the cause…
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ---------------------- STAGE 4: FRAUD SCREEN ---------------------- */}
      {(stage === "checks" || stage === "publishing") && (
        <div className="flex flex-col gap-3 p-6">
          <h2 className="text-lg font-extrabold">
            {title ? `Screening “${title}”` : "Screening this cause"}
          </h2>
          {checks.map((c, i) => (
            <div
              key={i}
              className={`flex items-center gap-3 rounded-xl border p-3 text-sm transition ${
                i < checksShown ? "border-accent/40 bg-accent/5" : "border-line"
              }`}
            >
              {i < checksShown ? (
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4 shrink-0 fill-current text-accent"
                >
                  <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
                </svg>
              ) : (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-line border-t-accent" />
              )}
              <div>
                <p className="font-bold">{c.label}</p>
                {i < checksShown && <p className="text-muted">{c.result}</p>}
              </div>
            </div>
          ))}
          {stage === "publishing" && (
            <p className="animate-pulse-soft mt-2 text-center text-muted">
              Publishing your cause…
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function Row({
  label,
  ok,
  note,
}: {
  label: string;
  ok: boolean;
  note: string;
}) {
  return (
    <div className="flex items-center justify-between border-b border-line/60 pb-2">
      <span className="text-muted">{label}</span>
      <span className={ok ? "font-bold text-accent" : "text-muted"}>
        {ok ? "✓ " : ""}
        {note}
      </span>
    </div>
  );
}
