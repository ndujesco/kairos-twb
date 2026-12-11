import { naira } from "@/lib/format";
import { SHOW_SIMULATED } from "@/lib/simulated";

/**
 * The receipt the institution's system returns once a Remita reference is
 * settled. It is what lands on the public ledger and in every giver's alert.
 */
export default function RemitaReceipt({
  rrr, student, matric, institution, amount, invoiceNo, paidAt,
}: {
  rrr: string; student: string; matric: string; institution: string;
  amount: number; invoiceNo: string; paidAt: Date;
}) {
  const rows: [string, string][] = [
    ["Institution", institution],
    ["Student", student],
    ["Matric number", matric],
    ["Remita reference", rrr],
    ["Description", "Tuition, 2025/2026 session"],
    ["Channel", "Kairos escrow transfer"],
    ["Date", paidAt.toLocaleString("en-NG", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })],
    ["Receipt number", invoiceNo],
  ];
  return (
    <article className="receipt-edge bg-wash px-4 pt-4">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-semibold text-paid-ink">Payment successful</p>
        <p className="text-meta text-muted">
          via Remita{SHOW_SIMULATED ? ", simulated" : ""}
        </p>
      </div>
      <dl className="figures mt-3 space-y-1.5 text-[14px]">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4">
            <dt className="shrink-0 text-ink-2">{k}</dt>
            <dd className="text-right">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 flex items-baseline justify-between border-t border-dashed border-line-strong pt-3">
        <span className="font-medium">Amount paid</span>
        <span className="amount text-[22px] font-semibold text-paid-ink">{naira(amount)}</span>
      </div>
      <p className="mt-2 text-meta text-ink-2">
        Settled directly to {institution}. The reference is now closed and cannot be paid again.
      </p>
    </article>
  );
}
