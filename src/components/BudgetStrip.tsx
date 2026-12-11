import { naira } from "@/lib/format";
import type { BudgetLine } from "./types";

/**
 * The picture of a cause is its budget.
 *
 * One bar the width of the goal, cut into the budget lines the organiser
 * published before raising. Inside each line: green for what has already been
 * paid to that provider, ochre hatching for money held in escrow, and an empty
 * track for what is still needed. Escrow is pooled for the whole cause, so it is
 * drawn filling the unpaid lines in the order they were published.
 */
export default function BudgetStrip({
  goal,
  raised,
  escrow,
  budget,
  size = "feed",
  settling = false,
}: {
  goal: number;
  raised: number;
  escrow: number;
  budget: BudgetLine[];
  size?: "feed" | "page";
  /** Plays the held-to-paid motion on freshly paid segments. */
  settling?: boolean;
}) {
  const lines = budget.length
    ? budget
    : [{ label: "Budget", amount: goal, spent: raised - escrow, vendor: "" }];
  const paid = lines.reduce((s, l) => s + Math.min(l.spent, l.amount), 0);
  const held = Math.max(0, escrow);
  const toGo = Math.max(0, goal - raised);

  // escrow poured into the unpaid part of each line, in published order
  const segments = lines.reduce<{ pool: number; out: (BudgetLine & { paidHere: number; heldHere: number })[] }>(
    (acc, l) => {
      const paidHere = Math.min(l.spent, l.amount);
      const heldHere = Math.min(l.amount - paidHere, acc.pool);
      return { pool: acc.pool - heldHere, out: [...acc.out, { ...l, paidHere, heldHere }] };
    },
    { pool: held, out: [] },
  ).out;

  const h = size === "page" ? "h-3" : "h-2.5";

  return (
    <div>
      <div
        className={`flex w-full gap-[3px] ${h}`}
        role="img"
        aria-label={`${naira(paid)} paid to providers, ${naira(held)} held in escrow, ${naira(toGo)} still needed, of ${naira(goal)}.`}
      >
        {segments.map((s, i) => (
          <div
            key={`${s.label}-${i}`}
            className="relative flex overflow-hidden rounded-[2px] bg-line"
            style={{ flexGrow: s.amount, flexBasis: 0, minWidth: 6 }}
            title={`${s.label}: ${naira(s.amount)}${s.vendor ? `, paid only to ${s.vendor}` : ""}`}
          >
            {s.paidHere > 0 && (
              <span
                className={`h-full bg-paid ${settling ? "animate-settle" : ""}`}
                style={{ width: `${(s.paidHere / s.amount) * 100}%` }}
              />
            )}
            {s.heldHere > 0 && (
              <span
                className="held-hatch h-full"
                style={{ width: `${(s.heldHere / s.amount) * 100}%` }}
              />
            )}
          </div>
        ))}
      </div>

      <dl
        className={`figures mt-2 flex flex-wrap gap-x-4 gap-y-1 ${size === "page" ? "text-[14px]" : "text-meta"}`}
      >
        {/* in the feed a zero is noise; on the cause page it is part of the record */}
        {(size === "page" || paid > 0) && (
          <Key swatch="bg-paid" label="paid to providers" value={paid} strong={paid > 0} />
        )}
        {(size === "page" || held > 0) && (
          <Key swatch="held-hatch" label="held in escrow" value={held} strong={held > 0} />
        )}
        {toGo > 0 && (
          <Key swatch="border border-line-strong bg-paper" label="still needed" value={toGo} />
        )}
      </dl>
    </div>
  );
}

function Key({
  swatch,
  label,
  value,
  strong,
}: {
  swatch: string;
  label: string;
  value: number;
  strong?: boolean;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <span className={`inline-block h-2.5 w-2.5 shrink-0 rounded-[2px] ${swatch}`} aria-hidden="true" />
      <dt className="sr-only">{label}</dt>
      <dd className="text-ink-2">
        <span className={`amount ${strong ? "font-semibold text-ink" : ""}`}>{naira(value)}</span>{" "}
        {label}
      </dd>
    </div>
  );
}

/** "Paid only to A, B and C": the providers named in the published budget. */
export function providerList(budget: BudgetLine[]) {
  const names = Array.from(new Set(budget.map((b) => b.vendor).filter(Boolean)));
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}
