"use client";

import { useEffect, useRef, useState } from "react";
import { listen, type AlertPayload } from "@/lib/alerts";
import NavIcon from "./NavIcon";

const DISMISSED = "kairos-alerts-not-now";

/**
 * Desktop alerts for the donor.
 *
 * Two ways in, because they fail in different situations:
 *
 *   1. Another tab announces the alert the instant a payout succeeds. This is
 *      what carries the demo - the session cookie is shared across tabs, so the
 *      donor tab cannot poll for its own alerts once the organizer signs in.
 *   2. A poll, for the ordinary case of one person in one tab whose money moved
 *      while they were elsewhere on the site.
 *
 * Email covers the case where the browser is closed entirely.
 */
export default function DesktopAlerts() {
  const seen = useRef<Set<string>>(new Set());
  const primed = useRef(false);
  const [perm, setPerm] = useState<NotificationPermission>("default");
  /* hidden until we know the browser can notify and the person has not said "not now" */
  const [offer, setOffer] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    setPerm(Notification.permission);
    try {
      setOffer(localStorage.getItem(DISMISSED) !== "1");
    } catch {
      setOffer(true);
    }
    navigator.serviceWorker?.register("/sw.js").catch(() => {});

    /** Raise one OS notification, through the worker when we have it. */
    const show = async (a: AlertPayload) => {
      if (seen.current.has(a.id)) return;
      seen.current.add(a.id);
      if (Notification.permission !== "granted") return;
      const payload = {
        kind: "kairos-notify",
        id: a.id,
        title: a.title,
        body: a.body,
        url: a.url || "/notifications",
      };
      /* serviceWorker.ready never rejects: if registration failed it simply
         never settles, and awaiting it would swallow the alert in silence.
         Give it a moment, then raise the notification directly instead. */
      const reg = await Promise.race([
        navigator.serviceWorker?.ready.catch(() => null) ??
          Promise.resolve(null),
        new Promise<null>((r) => setTimeout(() => r(null), 1500)),
      ]);
      try {
        if (reg?.active) reg.active.postMessage(payload);
        else new Notification(a.title, { body: a.body, icon: "/icon-192.png" });
      } catch {
        /* some browsers forbid the Notification constructor once a worker is
           controlling the page; the worker path above is the one that counts */
      }
    };

    /* 1 - announced by whichever tab did the payout */
    const stop = listen(show);

    /* 2 - and a poll, for this tab's own notifications */
    const tick = async () => {
      try {
        const r = await fetch("/api/notifications/latest", {
          cache: "no-store",
        });
        const { items } = await r.json();
        if (!primed.current) {
          items.forEach((n: { id: string }) => seen.current.add(n.id));
          primed.current = true;
          return;
        }
        for (const n of [...items].reverse()) {
          await show({
            id: n.id,
            title: n.title,
            body: n.body,
            url: n.causeSlug ? `/cause/${n.causeSlug}` : "/notifications",
          });
        }
      } catch {
        /* a poll failure must never break the page */
      }
    };

    tick();
    const id = setInterval(tick, 3000);
    /* a hidden tab has its timers throttled, so catch up the moment it is seen */
    const onVisible = () => document.visibilityState === "visible" && tick();
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
      stop();
    };
  }, []);

  if (!offer || perm === "granted" || perm === "denied") return null;

  return (
    <div
      role="region"
      aria-label="Payment alerts"
      className="animate-rise fixed bottom-5 right-5 z-50 hidden w-[300px] rounded-[10px] bg-paper p-4 shadow-[var(--lift)] ring-1 ring-line sm:block"
    >
      <div className="flex gap-3">
        <NavIcon name="Alerts" className="mt-0.5 h-5 w-5 shrink-0 text-indigo" />
        <div>
          <p className="text-[15px] font-semibold">Get payment alerts here</p>
          <p className="mt-0.5 text-[14px] leading-snug text-ink-2">
            This computer will tell you when money you gave is paid to a provider.
          </p>
          <div className="mt-3 flex gap-2">
            <button
              onClick={async () => setPerm(await Notification.requestPermission())}
              className="rounded-full bg-indigo px-4 py-1.5 text-[14px] font-semibold text-on-indigo hover:bg-indigo-hover"
            >
              Turn on alerts
            </button>
            <button
              onClick={() => {
                setOffer(false);
                try {
                  localStorage.setItem(DISMISSED, "1");
                } catch {}
              }}
              className="rounded-full px-3 py-1.5 text-[14px] font-medium text-ink-2 hover:bg-wash"
            >
              Not now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
