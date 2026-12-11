"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { UPKEEP_CAP, UPKEEP_RATE, giftForNet, upkeepFor } from "@/lib/fees";
import { naira } from "@/lib/format";
import { SHOW_SIMULATED } from "@/lib/simulated";
import NavIcon from "./NavIcon";
import KairosMark from "./KairosMark";
import NoPersonalAccounts from "./NoPersonalAccounts";

const PRESETS = [1000, 2000, 5000, 7000, 10000, 25000];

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
      setError("The smallest gift is ₦100.");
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
      aria-label={`Give to ${causeTitle}`}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[var(--scrim)] p-0 sm:items-center sm:p-4"
      onClick={(e) => e.target === e.currentTarget && stage !== "confirming" && onClose()}
    >
      <div className="animate-rise flex max-h-[92dvh] w-full max-w-[440px] flex-col overflow-y-auto overscroll-contain rounded-t-[14px] bg-paper shadow-[var(--lift)] ring-1 ring-line sm:max-h-[88dvh] sm:rounded-[12px]">
        {stage === "amount" && (
          <div className="px-5 pt-5 sm:px-6 sm:pt-6">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="text-[21px] font-semibold tracking-[-0.01em]">Give</h2>
                <p className="mt-0.5 text-[14px] text-ink-2">
                  to <span className="text-ink">{causeTitle}</span>
                </p>
              </div>
              <button onClick={onClose} aria-label="Close" className="-mr-1.5 rounded-full p-1.5 text-ink-2 hover:bg-wash">
                <NavIcon name="Close" className="h-5 w-5" />
              </button>
            </div>
            <p className="figures mt-3 text-[14px] text-ink-2">
              <span className="amount font-semibold text-ink">{naira(remaining)}</span> still needed
            </p>

            <fieldset className="mt-4">
              <legend className="sr-only">Choose an amount</legend>
              <div className="grid grid-cols-3 gap-2">
                {PRESETS.map((p) => {
                  const on = !custom && amount === p;
                  return (
                    <button
                      key={p}
                      disabled={p > remaining}
                      aria-pressed={on}
                      onClick={() => {
                        setAmount(p);
                        setCustom("");
                      }}
                      className={`amount rounded-[8px] border py-2.5 text-[15px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${
                        on ? "border-indigo bg-indigo-wash text-indigo" : "border-line-strong hover:bg-wash"
                      }`}
                    >
                      {naira(p)}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {remaining > 0 && (
              <button
                onClick={() => {
                  setCustom(String(balanceGift));
                  setError("");
                }}
                aria-pressed={isBalance}
                className={`mt-2 w-full rounded-[8px] border px-3.5 py-3 text-left transition-colors ${
                  isBalance ? "border-indigo bg-indigo-wash" : "border-line-strong hover:bg-wash"
                }`}
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="text-[15px] font-medium">Give the balance</span>
                  <span className="amount text-[16px] font-semibold">{naira(balanceGift)}</span>
                </span>
                <span className="mt-0.5 block text-meta text-ink-2">
                  The {naira(remaining)} still needed plus {naira(balanceGift - remaining)} upkeep, so the cause is fully funded.
                </span>
              </button>
            )}

            <label className="mt-2 flex items-center gap-2 rounded-[8px] border border-line-strong px-3.5 focus-within:border-indigo">
              <span className="amount text-[16px] text-muted" aria-hidden="true">₦</span>
              <input
                value={custom}
                onChange={(e) => setCustom(e.target.value)}
                placeholder="Another amount"
                aria-label="Another amount in naira"
                inputMode="numeric"
                className="amount w-full bg-transparent py-3 text-[16px] outline-none placeholder:font-sans placeholder:text-muted"
              />
            </label>

            {/* what happens to the money, in naira, before you confirm */}
            <dl className="figures mt-5 text-[14.5px]">
              <div className="flex justify-between py-1">
                <dt className="text-ink-2">You pay</dt>
                <dd className="amount">{naira(finalAmount || 0)}</dd>
              </div>
              <div className="flex justify-between py-1">
                <dt className="text-ink-2">Kairos upkeep, 2% capped at ₦5,000</dt>
                <dd className="amount">&minus;{naira(upkeep)}</dd>
              </div>
              <div className="mt-1 flex justify-between border-t border-line pt-2.5">
                <dt className="font-medium">Held in escrow for the cause</dt>
                <dd className="amount font-semibold text-held-ink">{naira(causeGets)}</dd>
              </div>
            </dl>
            <p className="mt-3 text-[13.5px] leading-relaxed text-ink-2">
              The organiser cannot touch it. It can only be paid to the providers in the published budget, and{" "}
              {guest
                ? "every payment appears on the public ledger."
                : "you get a receipt for your share of every payment."}
            </p>

            {guest ? (
              <p className="mt-4 rounded-[8px] bg-wash px-3.5 py-3 text-[13.5px] leading-relaxed text-ink-2" role="note">
                <span className="font-medium text-ink">You are giving as a guest, so your gift is anonymous.</span>{" "}
                Your name will not appear on the ledger. Personal receipts and alerts need an account.
              </p>
            ) : (
              <label className="mt-4 flex cursor-pointer items-center justify-between gap-4 rounded-[8px] border border-line px-3.5 py-3">
                <span>
                  <span className="block text-[15px] font-medium">Give anonymously</span>
                  <span className="mt-0.5 block text-meta text-ink-2">
                    Your name stays off the public ledger. You still get your receipts.
                  </span>
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-label="Give anonymously"
                  aria-checked={anonymous}
                  onClick={() => setAnonymous(!anonymous)}
                  className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${anonymous ? "bg-indigo" : "bg-line-strong"}`}
                >
                  <span
                    className={`absolute left-0 top-0.5 h-5 w-5 rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.3)] transition-transform ${
                      anonymous ? "translate-x-[22px]" : "translate-x-0.5"
                    }`}
                  />
                </button>
              </label>
            )}

            {error && (
              <p className="mt-3 rounded-[8px] bg-alert-wash px-3.5 py-2.5 text-[14px] text-alert" role="alert">
                {error}
              </p>
            )}

            {/* sticky, so the way forward stays on screen however long the form gets */}
            <div className="fade-to-paper sticky bottom-0 -mx-5 mt-2 px-5 pb-5 pt-4 sm:-mx-6 sm:px-6 sm:pb-6">
              <button
                onClick={toGateway}
                className="w-full rounded-full bg-indigo py-3 text-[16px] font-semibold text-on-indigo transition-colors hover:bg-indigo-hover"
              >
                Continue to bank transfer
              </button>
            </div>
          </div>
        )}

        {stage === "gateway" && (
          <div className="p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[19px] font-semibold">Pay by bank transfer</h2>
                <p className="mt-0.5 text-[14px] text-ink-2">To a one-time escrow account. It expires in 30 minutes.</p>
              </div>
              {SHOW_SIMULATED && (
                <span className="shrink-0 rounded-[4px] border border-line-strong px-1.5 py-0.5 text-[12px] text-ink-2" title="No real money moves in this prototype">
                  Simulated
                </span>
              )}
            </div>

            <dl className="figures mt-5 divide-y divide-line rounded-[10px] bg-wash px-4 text-[14.5px]">
              {[
                ["Bank", "Wema Bank (Kairos Escrow)"],
                ["Account number", checkout?.account.replace(/(\d{3})(\d{3})(\d{4})/, "$1 $2 $3")],
                ["Account name", `KAIROS ESCROW / ${checkout?.reference}`],
              ].map(([k, v]) => (
                <div key={k} className="flex items-baseline justify-between gap-4 py-3">
                  <dt className="text-ink-2">{k}</dt>
                  <dd className="text-right font-medium">{v}</dd>
                </div>
              ))}
              <div className="flex items-baseline justify-between gap-4 py-3">
                <dt className="text-ink-2">Amount</dt>
                <dd className="amount text-[20px] font-semibold">{naira(finalAmount)}</dd>
              </div>
            </dl>

            <NoPersonalAccounts where="transfer" className="mt-4" />

            <button
              onClick={confirmPayment}
              className="mt-5 w-full rounded-full bg-indigo py-3 text-[16px] font-semibold text-on-indigo transition-colors hover:bg-indigo-hover"
            >
              I have sent the transfer
            </button>
            <button
              onClick={() => setStage("amount")}
              className="mt-2 w-full rounded-full py-2.5 text-[15px] font-medium text-ink-2 transition-colors hover:bg-wash"
            >
              Change the amount
            </button>
          </div>
        )}

        {stage === "confirming" && (
          <div className="flex flex-col items-center gap-4 px-8 py-12 text-center" role="status">
            <KairosMark size={40} sand className="animate-breathe text-ink" />
            <p className="text-[16px] font-medium">Confirming your transfer</p>
            <p className="figures text-meta text-muted">Reference {checkout?.reference}</p>
          </div>
        )}

        {stage === "done" && (
          <div className="flex flex-col items-center px-7 pb-7 pt-9 text-center" role="status">
            <KairosMark size={44} sand className="text-ink" />
            <h2 className="mt-4 text-[21px] font-semibold">Gift received</h2>
            <p className="mt-2 text-[15px] leading-relaxed text-ink-2">
              <span className="amount font-semibold text-held-ink">{naira(causeGets)}</span> is held in escrow for this cause, after {naira(upkeep)} upkeep.{" "}
              {guest
                ? "Your gift is anonymous. Every payment to a provider will show on the public ledger."
                : "When it is paid to a provider, you will get an alert showing your share of that payment."}
            </p>
            <button
              onClick={onClose}
              className="mt-6 w-full rounded-full bg-indigo py-3 text-[16px] font-semibold text-on-indigo hover:bg-indigo-hover"
            >
              Done
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
