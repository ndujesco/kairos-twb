"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import KairosMark from "@/components/KairosMark";

/* Outside the component, so typing never remounts the input it wraps. */
function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-baseline justify-between text-[14px] font-medium">
        {label}
        {hint && <span className="font-normal text-muted">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

/**
 * Demo personas, so the stage launcher can land on a filled-in form.
 * Only these handles prefill, and only with the seeded demo password.
 */
const DEMO: Record<string, string> = { ugo: "password", abby: "password", okefe: "password" };

export default function LoginClient() {
  const router = useRouter();
  const params = useSearchParams();
  const as = (params.get("as") || "").toLowerCase().trim();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // shared fields, prefilled when the stage launcher names a persona
  const [handle, setHandle] = useState(as in DEMO ? as : "");
  const [password, setPassword] = useState(DEMO[as] ?? "");

  // signup fields
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");

  async function signin() {
    if (!handle.trim() || !password) {
      setError("Enter your handle and password.");
      return;
    }
    setError("");
    setBusy(true);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ handle, password }),
    });
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      setError(j.error || "That handle and password do not match.");
      setBusy(false);
      return;
    }
    const next = params.get("next");
    router.push(next && /^\/(?!\/|\\)/.test(next) ? next : "/");
    router.refresh();
  }

  async function signup() {
    if (!name.trim() || !handle.trim()) {
      setError("Fill in your name and a handle.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setError("");
    setBusy(true);
    const res = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, handle, password, email }),
    });
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      setError(j.error || "We could not create the account. Try another handle.");
      setBusy(false);
      return;
    }
    const next = params.get("next");
    router.push(next && /^\/(?!\/|\\)/.test(next) ? next : "/");
    router.refresh();
  }

  const inputCls =
    "w-full rounded-[8px] border border-line-strong bg-paper px-3.5 py-3 text-[16px] outline-none placeholder:text-muted focus:border-indigo";

  return (
    <div className="flex min-h-dvh flex-col bg-paper md:flex-row">
      {/* What Kairos is, shown rather than told: the alert a giver receives. */}
      <aside className="flex flex-col gap-6 border-b border-line bg-wash px-6 py-7 md:w-[48%] md:justify-center md:border-b-0 md:border-r md:px-14 md:py-12">
        <div className="flex items-center gap-2">
          <KairosMark size={26} sand className="text-ink" />
          <span className="text-[19px] font-semibold tracking-[-0.02em]">Kairos</span>
        </div>
        <div className="max-w-[30rem]">
          <h1 className="text-[28px] font-semibold leading-[1.12] tracking-[-0.025em] md:text-[40px]">
            Know where every naira you give goes.
          </h1>
          <p className="mt-3 max-w-[42ch] text-[16px] leading-relaxed text-ink-2 md:text-[17px]">
            Gifts are held in escrow and paid only to the providers named in a published budget. Each time money moves, you get a receipt for your share.
          </p>
        </div>

        <figure className="hidden max-w-[24rem] md:block" aria-label="An example alert">
          <div className="receipt-edge bg-paper px-5 pt-4 shadow-[0_1px_0_var(--line)]">
            <p className="text-[14px] font-semibold">Money moved: laptop paid for</p>
            <p className="mt-0.5 text-[13.5px] text-ink-2">A laptop for &#7884;l&aacute;m&iacute;d&eacute;&rsquo;s final-year project</p>
            <p className="figures mt-3 text-[13px] text-ink-2">Your share of this payment</p>
            <p className="figures flex items-baseline gap-2">
              <span className="amount text-[28px] font-semibold text-paid-ink">&#8358;91,935</span>
              <span className="text-[13.5px] text-ink-2">of your &#8358;100,000</span>
            </p>
            <dl className="figures mt-3 space-y-1 border-t border-dashed border-line-strong pt-3 text-[13.5px]">
              <div className="flex justify-between"><dt className="text-ink-2">Paid to</dt><dd>Kola Computers, Computer Village</dd></div>
              <div className="flex justify-between"><dt className="text-ink-2">Whole payment</dt><dd className="amount">&#8358;285,000</dd></div>
            </dl>
          </div>
          <figcaption className="mt-3 text-meta text-muted">An alert from one of the causes on Kairos.</figcaption>
        </figure>
      </aside>

      <main className="flex flex-1 flex-col justify-center px-6 py-8 md:px-16">
        <div className="mx-auto w-full max-w-[24rem]">
          <div role="tablist" className="mb-7 flex border-b border-line">
            {(["signin", "signup"] as const).map((m) => (
              <button
                key={m}
                role="tab"
                aria-selected={mode === m}
                onClick={() => { setMode(m); setError(""); }}
                className={`relative flex-1 pb-3 text-[15px] transition-colors ${mode === m ? "font-semibold text-ink" : "text-muted hover:text-ink"}`}
              >
                {m === "signin" ? "Sign in" : "Create an account"}
                {mode === m && <span className="absolute inset-x-0 -bottom-px h-[3px] rounded-full bg-indigo" />}
              </button>
            ))}
          </div>

          <h2 className="text-[24px] font-semibold tracking-[-0.02em]">
            {mode === "signin" ? "Welcome back" : "Join Kairos"}
          </h2>
          <p className="mb-6 mt-1 text-[15px] text-ink-2">
            {mode === "signin"
              ? "Sign in to give, follow your receipts or manage a cause."
              : "You need no ID to join or to give. We check identity only when you start a cause."}
          </p>

          {mode === "signin" ? (
            <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); signin(); }}>
              <Field label="Handle">
                <input value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="ada_gives" autoCapitalize="none" autoComplete="username" className={inputCls} />
              </Field>
              <Field label="Password">
                <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" autoComplete="current-password" className={inputCls} />
              </Field>
              {error && <p className="rounded-[8px] bg-alert-wash px-3.5 py-2.5 text-[14px] text-alert" role="alert">{error}</p>}
              <button type="submit" disabled={busy} className="mt-1 rounded-full bg-indigo py-3 text-[16px] font-semibold text-on-indigo transition-colors hover:bg-indigo-hover disabled:opacity-60">
                {busy ? "Signing in" : "Sign in"}
              </button>
            </form>
          ) : (
            <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); signup(); }}>
              <Field label="Full name">
                <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className={inputCls} />
              </Field>
              <Field label="Handle" hint="letters, numbers, _">
                <input value={handle} onChange={(e) => setHandle(e.target.value.replace(/[^a-zA-Z0-9_]/g, ""))} placeholder="ada_gives" autoCapitalize="none" autoComplete="username" className={inputCls} />
              </Field>
              <Field label="Email" hint="optional, for receipts">
                <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoCapitalize="none" autoComplete="email" className={inputCls} />
              </Field>
              <Field label="Password" hint="6 characters or more">
                <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" autoComplete="new-password" className={inputCls} />
              </Field>
              {error && <p className="rounded-[8px] bg-alert-wash px-3.5 py-2.5 text-[14px] text-alert" role="alert">{error}</p>}
              <button type="submit" disabled={busy} className="mt-1 rounded-full bg-indigo py-3 text-[16px] font-semibold text-on-indigo transition-colors hover:bg-indigo-hover disabled:opacity-60">
                {busy ? "Creating your account" : "Create an account"}
              </button>
              <p className="text-meta text-ink-2">
                With an email, we send you a receipt every time money you gave is paid to a provider.
              </p>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
