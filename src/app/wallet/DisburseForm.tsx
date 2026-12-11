"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import RemitaReceipt from "./RemitaReceipt";
import { announce } from "@/lib/alerts";
import { naira } from "@/lib/format";
import { SHOW_SIMULATED } from "@/lib/simulated";

type Item = {
  label: string;
  remaining: number;
  vendor: string;
  rrr?: string | null;
  rrrStudent?: string | null;
  rrrMatric?: string | null;
};

export default function DisburseForm({
  causeId,
  escrow,
  items,
  causeTitle,
}: {
  causeId: string;
  escrow: number;
  items: Item[];
  causeTitle?: string;
}) {
  const router = useRouter();
  const payable = items.filter((i) => i.remaining > 0);
  const [label, setLabel] = useState(payable[0]?.label ?? "");
  const [amount, setAmount] = useState("");
  const [stage, setStage] = useState<"idle" | "paying" | "done">("idle");
  const [step, setStep] = useState(0);
  const [result, setResult] = useState<{ invoiceNo: string; notified: number } | null>(null);
  const [error, setError] = useState("");

  const selected = items.find((i) => i.label === label);
  const maxPay = Math.min(escrow, selected?.remaining ?? 0);

  const isFees = Boolean(selected?.rrr);
  /* A Remita reference settles the whole balance or nothing, so the cause has
     to be funded before the button means anything. */
  const short = isFees ? Math.max(0, (selected?.remaining ?? 0) - escrow) : 0;

  /* Settling a school fee is a different act from paying a supplier: the
     reference carries the student, the fee and the institution, so there is
     no amount to type and nothing to misdirect. */
  const STEPS = isFees
    ? [
        "Looking up the reference with Remita…",
        "Confirming the biller and the amount…",
        "Checking the reference is still unpaid…",
        "Releasing from escrow…",
        "Settling to the institution…",
      ]
    : [
        "Matching the payment to its budget line…",
        "Confirming the provider named on that line…",
        "Releasing from escrow…",
      ];

  async function pay() {
    const amt = isFees
      ? (selected?.remaining ?? 0)
      : parseInt(amount.replace(/\D/g, ""), 10) || 0;
    if (amt <= 0) return setError("Enter how much to pay this provider.");
    setError("");
    setStage("paying");
    setStep(0);
    for (let i = 0; i < STEPS.length; i++) {
      setStep(i);
      await new Promise((r) => setTimeout(r, isFees ? 1000 : 500));
    }
    const res = await fetch(`/api/causes/${causeId}/disburse`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ budgetLabel: label, amount: amt }),
    });
    const j = await res.json();
    if (!res.ok) {
      setError(j.error || "Payment failed");
      setStage("idle");
      return;
    }
    /* Tell the donor's tab directly. It shares this browser's session cookie,
       so it cannot poll for its own alert once the organizer is signed in. */
    announce(j.alerts ?? []);

    setResult({ invoiceNo: j.invoiceNo, notified: j.notified });
    setStage("done");
    router.refresh();
  }

  if (payable.length === 0) return null;

  if (stage === "done" && result && isFees && selected)
    return (
      <div className="animate-rise mt-4">
        <RemitaReceipt
          rrr={selected.rrr as string}
          student={selected.rrrStudent || "Not given"}
          matric={selected.rrrMatric || "Not given"}
          institution={selected.vendor}
          amount={selected.remaining}
          invoiceNo={result.invoiceNo}
          paidAt={new Date()}
        />
        <p className="mt-3 text-[14px] text-ink-2">
          <span className="font-medium text-ink">
            {result.notified} {result.notified === 1 ? "giver was" : "givers were"} sent
          </span>{" "}
          their share of this payment, by alert and by email.
        </p>
      </div>
    );

  if (stage === "done" && result)
    return (
      <div className="animate-rise mt-4 rounded-[10px] bg-paid-wash px-4 py-3.5">
        <p className="font-medium text-paid-ink">Paid to {selected?.vendor}</p>
        <p className="mt-1 text-[14px] text-ink-2">
          Invoice {result.invoiceNo}.{" "}
          <span className="font-medium text-ink">
            {result.notified} {result.notified === 1 ? "giver was" : "givers were"} sent
          </span>{" "}
          a receipt for their share of this payment.
        </p>
      </div>
    );

  if (stage === "paying")
    return (
      <div className="mt-4 rounded-[10px] bg-wash px-4 py-4" role="status">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-[15px] font-medium">{STEPS[step]}</p>
          {isFees && SHOW_SIMULATED && (
            <span className="shrink-0 rounded-[4px] border border-line-strong px-1.5 py-0.5 text-[12px] text-ink-2">Simulated</span>
          )}
        </div>
        <div className="mt-3 flex gap-1">
          {STEPS.map((_, i) => (
            <span key={i} className={`h-1 flex-1 rounded-[2px] transition-colors ${i <= step ? "bg-ink" : "bg-line"}`} />
          ))}
        </div>
        {isFees && <p className="figures mt-3 text-meta text-muted">Remita reference {selected?.rrr}</p>}
      </div>
    );

  return (
    <div className="mt-4 rounded-[10px] border border-line px-4 py-4">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[16px] font-semibold">{isFees ? "Pay the school" : "Pay a provider"}</p>
        <p className="figures text-meta text-ink-2">
          <span className="amount font-medium text-held-ink">{naira(escrow)}</span> held
        </p>
      </div>

      <label className="mt-3 block">
        <span className="sr-only">Budget line to pay</span>
        <select
          value={label}
          onChange={(e) => {
            setLabel(e.target.value);
            setAmount("");
          }}
          className="figures w-full rounded-[8px] border border-line-strong bg-paper px-3 py-2.5 text-[14.5px] outline-none focus:border-indigo"
        >
          {payable.map((i) => (
            <option key={i.label} value={i.label}>
              {i.label}, to {i.vendor} ({naira(i.remaining)} left)
            </option>
          ))}
        </select>
      </label>

      {isFees ? (
        <div className="mt-3">
          <dl className="figures divide-y divide-line rounded-[8px] bg-wash px-3.5 text-[14px]">
            <div className="flex justify-between gap-3 py-2.5">
              <dt className="text-ink-2">Remita reference</dt>
              <dd className="font-medium">{selected?.rrr}</dd>
            </div>
            <div className="flex justify-between gap-3 py-2.5">
              <dt className="text-ink-2">Student</dt>
              <dd className="text-right">{selected?.rrrStudent}, {selected?.rrrMatric}</dd>
            </div>
            <div className="flex justify-between gap-3 py-2.5">
              <dt className="text-ink-2">Amount due</dt>
              <dd className="amount font-semibold">{naira(selected?.remaining ?? 0)}</dd>
            </div>
          </dl>
          {short > 0 && (
            <p className="mt-3 rounded-[8px] bg-held-wash px-3.5 py-2.5 text-[14px] text-held-ink">
              {naira(short)} more is needed first. A fee reference is paid in full or not at all.
            </p>
          )}
          <button
            onClick={pay}
            disabled={short > 0}
            className="mt-3 w-full rounded-full bg-indigo py-3 text-[15px] font-semibold text-on-indigo transition-colors hover:bg-indigo-hover disabled:cursor-not-allowed disabled:bg-line disabled:text-muted"
          >
            Pay fees
          </button>
          <p className="mt-2.5 text-meta text-ink-2">
            The reference belongs to one student, one fee and one institution. There is no amount to type and nowhere else the money can go.
          </p>
        </div>
      ) : (
        <div className="mt-2 flex gap-2">
          <label className="flex min-w-0 flex-1 items-center gap-1.5 rounded-[8px] border border-line-strong pl-3 pr-1.5 focus-within:border-indigo">
            <span className="amount text-muted" aria-hidden="true">₦</span>
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={`Up to ${naira(maxPay).slice(1)}`}
              aria-label="Amount to pay"
              inputMode="numeric"
              className="amount w-full min-w-0 bg-transparent py-2.5 text-[15px] outline-none placeholder:text-muted"
            />
            <button
              type="button"
              onClick={() => setAmount(String(maxPay))}
              className="rounded-[6px] px-2 py-1 text-[13px] font-medium text-indigo hover:bg-indigo-wash"
            >
              All
            </button>
          </label>
          <button
            onClick={pay}
            className="shrink-0 rounded-full bg-indigo px-5 py-2.5 text-[15px] font-semibold text-on-indigo transition-colors hover:bg-indigo-hover"
          >
            Pay
          </button>
        </div>
      )}

      {error && (
        <p className="mt-3 rounded-[8px] bg-alert-wash px-3.5 py-2.5 text-[14px] text-alert" role="alert">{error}</p>
      )}
      {!isFees && (
        <p className="mt-2.5 text-meta text-ink-2">
          Paid to the provider&rsquo;s account on the budget, never to you. Each giver is sent a receipt for their share.
        </p>
      )}
    </div>
  );
}
