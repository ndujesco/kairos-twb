import Link from "next/link";
import { dbConnect } from "@/lib/db";
import { Cause, Disbursement } from "@/lib/models";
import { naira, timeAgo } from "@/lib/format";

type RecentPayment = {
  _id: unknown;
  amount: number;
  vendorName: string;
  createdAt: Date;
  cause?: { slug: string; title: string } | null;
};

export default async function RightRail({ guest = false }: { guest?: boolean }) {
  await dbConnect();
  const [raising, recent, totals] = await Promise.all([
    Cause.find({ status: "live" }).sort({ donorCount: -1 }).limit(3).lean(),
    Disbursement.find({})
      .sort({ createdAt: -1 })
      .limit(4)
      .populate<{ cause: { slug: string; title: string } | null }>("cause", "slug title")
      .lean() as unknown as Promise<RecentPayment[]>,
    Disbursement.aggregate<{ total: number; payments: number }>([
      { $group: { _id: null, total: { $sum: "$amount" }, payments: { $sum: 1 } } },
    ]),
  ]);
  const impact = totals[0];

  return (
    <aside className="sticky top-0 hidden h-dvh w-[340px] shrink-0 flex-col gap-5 overflow-y-auto pb-6 pl-7 pr-2 pt-2.5 lg:flex">
      <form
        action="/explore"
        className="flex shrink-0 items-center gap-3 rounded-full border border-transparent bg-wash px-4 py-2.5 text-muted focus-within:border-indigo focus-within:bg-paper"
      >
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <path d="m20 20-4.6-4.6M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13Z" />
        </svg>
        <input
          name="q"
          aria-label="Search causes"
          placeholder="Search causes"
          className="w-full min-w-0 bg-transparent text-[15px] text-ink outline-none placeholder:text-muted"
        />
      </form>

      <section className="shrink-0 rounded-[10px] border border-line">
        <header className="px-4 pb-1 pt-3.5">
          <h2 className="text-[17px] font-semibold">Recent payments to providers</h2>
          <p className="figures mt-0.5 text-meta text-muted">
            {naira(impact?.total ?? 0)} paid in {impact?.payments ?? 0} payments, none to an organiser
          </p>
        </header>
        <ol>
          {recent.map((p) => (
            <li key={String(p._id)} className="border-t border-line first:border-t-0">
              <Link
                href={p.cause ? `/cause/${p.cause.slug}` : "/explore"}
                className="grid grid-cols-[1fr_auto] gap-x-3 px-4 py-2.5 transition-colors hover:bg-wash"
              >
                <span className="min-w-0">
                  <span className="block truncate text-[14px] font-medium">{p.vendorName}</span>
                  <span className="block truncate text-meta text-muted">{p.cause?.title}</span>
                </span>
                <span className="text-right">
                  <span className="amount block text-[15px] font-semibold text-paid-ink">{naira(p.amount)}</span>
                  <span className="block text-meta text-muted">{timeAgo(p.createdAt)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </section>

      <section className="shrink-0">
        <h2 className="px-1 text-[17px] font-semibold">Still raising</h2>
        <ul className="mt-2 space-y-1">
          {raising.map((c) => {
            const paid = Math.max(0, c.raised - (c.escrowBalance ?? 0));
            const held = Math.max(0, c.escrowBalance ?? 0);
            const need = Math.max(0, c.goal - c.raised);
            return (
              <li key={String(c._id)}>
                <Link href={`/cause/${c.slug}`} className="block rounded-[10px] px-1 py-2 transition-colors hover:bg-wash">
                  <span className="block text-[14.5px] font-medium leading-snug">{c.title}</span>
                  <span className="mt-1.5 flex h-1.5 overflow-hidden rounded-[2px] bg-line" aria-hidden="true">
                    <span className="bg-paid" style={{ width: `${(paid / c.goal) * 100}%` }} />
                    <span className="held-hatch" style={{ width: `${(held / c.goal) * 100}%` }} />
                  </span>
                  <span className="figures mt-1 block text-meta text-muted">
                    <span className="amount text-ink-2">{naira(need)}</span> still needed
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="shrink-0 rounded-[10px] bg-wash px-4 py-3.5">
        <h2 className="text-[15px] font-semibold">How your money moves</h2>
        <ol className="mt-2.5 space-y-2.5 text-[14px] leading-snug text-ink-2">
          {[
            "You give. The money is held in escrow, not by the organiser.",
            "It can only be paid to the providers named in the budget.",
            "You are told your share of every payment, with the receipt.",
          ].map((step, i) => (
            <li key={i} className="grid grid-cols-[18px_1fr] gap-2">
              <span className="figures font-semibold text-ink">{i + 1}</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </section>

      {guest && (
        <section className="shrink-0 rounded-[10px] border border-line p-4">
          <h2 className="text-[17px] font-semibold">Keep your receipts</h2>
          <p className="mt-1.5 text-[14px] leading-relaxed text-ink-2">
            With an account, every payment from your gift comes back to you as an alert with its receipt.
          </p>
          <Link
            href="/login"
            className="mt-3.5 block rounded-full bg-indigo px-4 py-2.5 text-center text-[15px] font-semibold text-on-indigo hover:bg-indigo-hover"
          >
            Create an account
          </Link>
        </section>
      )}

      <p className="px-1 text-[12.5px] leading-relaxed text-muted">
        A working prototype. Bank transfers, Remita settlement and the NIN check are simulated.
      </p>
    </aside>
  );
}
