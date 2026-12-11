"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import NoPersonalAccounts from "./NoPersonalAccounts";
import { SHOW_SIMULATED } from "@/lib/simulated";
import { UPKEEP_CAP, UPKEEP_RATE, giftForNet, upkeepFor } from "@/lib/fees";

const PRESETS = [1000, 2000, 5000, 7000, 10000, 25000];

function naira(n: number) {
  return "₦" + Math.round(n).toLocaleString("en-NG");
}

export default function DonateModal({
  causeId,
  causeTitle,
  remaining,
  upkeepTaken = 0,
  guest = false,
  onClose,
}: {
  causeId: string;
  causeTitle: string;
  remaining: number;
  upkeepTaken?: number;
  guest?: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [amount, setAmount] = useState<number>(7000);
  const [custom, setCustom] = useState("");
  const [anonymous, setAnonymous] = useState(guest);
  const [stage, setStage] = useState<
    "amount" | "gateway" | "confirming" | "done"
  >("amount");
  const [error, setError] = useState("");

  const finalAmount = custom
    ? parseInt(custom.replace(/\D/g, ""), 10) || 0
    : amount;

  /* Upkeep: 2% of the gift, capped at ₦5,000 per cause. The donor pays what they
     chose; this comes off before the money reaches escrow. Same function the
     donate route uses, so the figure shown here is the figure that posts. */
  const upkeep = upkeepFor(finalAmount, upkeepTaken);
  const causeGets = Math.max(0, finalAmount - upkeep);

  /* What someone must pay for the cause to land exactly on its goal, upkeep
     included. Offering this saves the donor doing the fee arithmetic to find
     out that giving the remaining figure leaves the cause short. */
  const balanceGift = giftForNet(remaining, upkeepTaken);
  const isBalance = finalAmount === balanceGift;

  // stable fake checkout details, generated once when checkout starts
  const [checkout, setCheckout] = useState<{
    account: string;
    reference: string;
  } | null>(null);

  function toGateway() {
    if (finalAmount < 100) {
      setError("Minimum donation is ₦100");
      return;
    }
    if (causeGets > remaining) {
      /* Invert the fee to find the biggest gift whose net still fits. */
      const room = Math.max(0, UPKEEP_CAP - upkeepTaken);
      const maxGift =
        Math.round(remaining * UPKEEP_RATE) >= room
          ? remaining + room
          : Math.floor(remaining / (1 - UPKEEP_RATE));
      setError(
        `Only ${naira(remaining)} more is needed. Please give ${naira(maxGift)} or less.`,
      );
      return;
    }
    setError("");
    setCheckout(
      (c) =>
        c ?? {
          account: String(
            9_000_000_000 + Math.floor(Math.random() * 999_999_999),
          ),
          reference:
            "KAI-" + Math.random().toString(36).slice(2, 8).toUpperCase(),
        },
    );
    setStage("gateway");
  }

  async function confirmPayment() {
    try {
      setStage("confirming");
      await new Promise((r) => setTimeout(r, 1800)); // gateway "verifying transfer"
      const res = await fetch(`/api/causes/${causeId}/donate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: finalAmount, anonymous }),
        signal: AbortSignal.timeout(12000),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        setError(j.error || "Payment failed");
        setStage("amount");
        return;
      }
      setStage("done");
      router.refresh();
    } catch {
      setError(
        "The connection was interrupted. Check the public ledger before trying again.",
      );
      setStage("amount");
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Donate to this cause"
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#5b708366] p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={(e) =>
        e.target === e.currentTarget && stage !== "confirming" && onClose()
      }
    >
      <div className="flex max-h-[92dvh] w-full max-w-md animate-slide-up flex-col overflow-y-auto overscroll-contain rounded-t-2xl bg-background shadow-[0_0_40px_rgba(0,186,124,0.15)] ring-1 ring-line sm:max-h-[88dvh] sm:rounded-2xl">
        {/* ------------------------------ amount ------------------------------ */}
        {stage === "amount" && (
          <div className="p-5 sm:p-6">
            <div className="mb-1 flex items-center justify-between">
              <h2 className="text-xl font-extrabold">Donate</h2>
              <button
                onClick={onClose}
                aria-label="Close"
                className="rounded-full p-1 text-muted hover:bg-raised"
              >
                ✕
              </button>
            </div>
            <p className="mb-1 text-sm text-muted">
              to <span className="text-foreground">{causeTitle}</span>
            </p>
            <p className="mb-4 text-[13px] font-bold text-accent">
              {naira(remaining)} still needed to reach the goal
            </p>

            <div className="mb-3 grid grid-cols-3 gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p}
                  disabled={p > remaining}
                  onClick={() => {
                    setAmount(p);
                    setCustom("");
                  }}
                  className={`rounded-full border px-2 py-2 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-30 ${
                    !custom && amount === p
                      ? "border-accent bg-accent/15 text-accent"
                      : "border-line hover:bg-surface"
                  }`}
                >
                  {naira(p)}
                </button>
              ))}
            </div>
            {remaining > 0 && (
              <button
                onClick={() => {
                  setCustom(String(balanceGift));
                  setError("");
                }}
                className={`mb-3 w-full rounded-xl border px-4 py-3 text-left transition ${
                  isBalance
                    ? "border-accent bg-accent/15"
                    : "border-accent/40 hover:bg-accent/10"
                }`}
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="text-sm font-bold text-accent">
                    Donate the balance
                  </span>
                  <span className="text-base font-extrabold text-accent">
                    {naira(balanceGift)}
                  </span>
                </span>
                <span className="mt-0.5 block text-[12px] leading-snug text-muted">
                  Covers the {naira(remaining)} still needed plus the{" "}
                  {naira(balanceGift - remaining)} upkeep, so the cause is fully
                  funded.
                </span>
              </button>
            )}

            <input
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              placeholder="Custom amount (₦)"
              inputMode="numeric"
              className="mb-4 w-full rounded-xl border border-line bg-transparent px-4 py-3 outline-none placeholder:text-muted focus:border-accent"
            />

            <div className="mb-3 rounded-xl border border-line bg-surface p-3 text-[13px] leading-snug text-muted">
              Your {naira(finalAmount || 0)} goes into{" "}
              <b className="text-foreground">escrow</b>, not the
              organizer&rsquo;s account. It is only paid out to verified
              vendors, and you{" "}
              {guest
                ? "can follow every payment on the public ledger."
                : "get a receipt for your share of every payment."}
            </div>

            {/* the upkeep line, in naira, before you confirm */}
            <div className="mb-3 rounded-xl border border-line p-3 text-[13px]">
              <div className="flex justify-between py-0.5">
                <span className="text-muted">You pay</span>
                <span className="font-bold">{naira(finalAmount || 0)}</span>
              </div>
              <div className="flex justify-between py-0.5">
                <span className="text-muted">
                  Kairos upkeep (2%, capped at ₦5,000)
                </span>
                <span className="font-bold">&minus;{naira(upkeep)}</span>
              </div>
              <div className="mt-2 flex justify-between border-t border-line pt-2">
                <span className="font-bold">The cause receives</span>
                <span className="font-bold text-accent">
                  {naira(causeGets)}
                </span>
              </div>
              <p className="mt-2 text-[12px] leading-snug text-muted">
                Deducted before the money reaches escrow, and posted on the
                public ledger.
              </p>
            </div>

            {guest ? (
              <div
                className="mb-4 rounded-xl border border-accent/30 bg-accent/10 p-3 text-sm"
                role="note"
              >
                <p className="font-bold">Your donation will be anonymous</p>
                <p className="mt-1 text-muted">
                  You’re giving as a guest. Your name won’t appear on the public
                  ledger. Personal receipts and notifications require an
                  account.
                </p>
              </div>
            ) : (
              <label className="mb-4 flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-line p-3">
                <span>
                  <span className="block text-sm font-bold">
                    Donate anonymously
                  </span>
                  <span className="mt-0.5 block text-[13px] leading-snug text-muted">
                    Your name won&rsquo;t appear on the cause&rsquo;s public
                    ledger. You still get your receipts.
                  </span>
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-label="Donate anonymously"
                  aria-checked={anonymous}
                  onClick={() => setAnonymous(!anonymous)}
                  className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                    anonymous ? "bg-accent" : "bg-raised"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-5 w-5 rounded-full bg-[var(--knob)] shadow-[0_1px_3px_rgba(0,0,0,0.35)] transition-transform ${
                      anonymous ? "translate-x-[22px]" : "translate-x-0.5"
                    }`}
                    style={{ left: 0 }}
                  />
                </button>
              </label>
            )}

            {error && <p className="mb-3 text-sm text-rose-400">{error}</p>}

            {/* sticky, so the way forward is on screen no matter how long the
                form gets on a short window */}
            <div className="fade-to-bg sticky bottom-0 -mx-5 -mb-5 px-5 pb-5 pt-3 sm:-mx-6 sm:-mb-6 sm:px-6 sm:pb-6">
              <button
                onClick={toGateway}
                className="w-full rounded-full bg-accent py-3 font-bold text-on-accent transition hover:bg-accent/90"
              >
                Continue to payment
              </button>
            </div>
          </div>
        )}

        {/* ----------------------------- gateway ------------------------------ */}
        {stage === "gateway" && (
          <div className="p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
              <div>
                <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-muted">
                  Kairos Secure Checkout
                  {SHOW_SIMULATED && (
                    <span
                      className="rounded-full border border-line px-2 py-px text-[10px] normal-case tracking-normal"
                      title="No real money moves in this prototype"
                    >
                      Simulated
                    </span>
                  )}
                </p>
                <p className="text-sm text-muted">Pay with bank transfer</p>
              </div>
              <span className="text-xl font-extrabold text-accent">
                {naira(finalAmount)}
              </span>
            </div>

            <p className="mb-3 text-sm text-muted">
              Transfer <b className="text-foreground">{naira(finalAmount)}</b>{" "}
              to the one-time account below. It expires in 30 minutes.
            </p>

            <div className="mb-4 flex flex-col gap-2 rounded-xl border border-line bg-surface p-4 font-mono text-sm">
              <div className="flex justify-between">
                <span className="text-muted">Bank</span>
                <b>Wema Bank (Kairos Escrow)</b>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Account number</span>
                <b className="tracking-wider">{checkout?.account}</b>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Account name</span>
                <b>KAIROS ESCROW / {checkout?.reference}</b>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Amount</span>
                <b className="text-accent">{naira(finalAmount)}</b>
              </div>
            </div>

            <NoPersonalAccounts where="transfer" className="mb-4" />

            <button
              onClick={confirmPayment}
              className="w-full rounded-full bg-accent py-3 font-bold text-on-accent transition hover:bg-accent/90"
            >
              I have completed this transfer
            </button>
            <button
              onClick={() => setStage("amount")}
              className="mt-2 w-full rounded-full border border-line py-2.5 text-sm font-bold text-muted transition hover:bg-surface"
            >
              ← Change amount
            </button>
            <p className="mt-3 text-center text-[12px] text-muted">
              Use the payment reference above for this transfer.
            </p>
          </div>
        )}

        {/* ---------------------------- confirming ---------------------------- */}
        {stage === "confirming" && (
          <div className="flex flex-col items-center gap-4 p-10">
            <div className="h-10 w-10 animate-spin rounded-full border-[3px] border-line border-t-accent" />
            <p className="animate-pulse-soft text-muted">
              Confirming your transfer…
            </p>
            <p className="font-mono text-[12px] text-muted">
              {checkout?.reference}
            </p>
          </div>
        )}

        {/* ------------------------------- done ------------------------------- */}
        {stage === "done" && (
          <div className="flex flex-col items-center gap-3 p-8 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-accent/15 text-accent">
              <svg viewBox="0 0 24 24" className="h-8 w-8 fill-current">
                <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
              </svg>
            </div>
            <h2 className="text-xl font-extrabold">Donation received</h2>
            <p className="text-sm leading-snug text-muted">
              {naira(causeGets)} is now held in escrow for this cause after{" "}
              {naira(upkeep)} upkeep.{" "}
              {guest
                ? "Your donation is anonymous. Follow this cause’s public ledger to see payments to vendors."
                : "Whenever it is paid out to a vendor, you get a notification showing your share of the payment."}
            </p>
            <button
              onClick={onClose}
              className="mt-2 w-full rounded-full bg-accent py-3 font-bold text-on-accent hover:bg-accent/90"
            >
              Done
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
