import Link from "next/link";
import { redirect } from "next/navigation";
import { dbConnect } from "@/lib/db";
import { Cause, Disbursement, Donation } from "@/lib/models";
import { getSessionUser } from "@/lib/session";
import { naira } from "@/lib/format";
import BudgetStrip from "@/components/BudgetStrip";
import DisburseForm from "./DisburseForm";
import WalletTabs from "./WalletTabs";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Wallet",
  robots: { index: false },
};

const STATUS: Record<string, { label: string; cls: string }> = {
  live: { label: "Raising", cls: "bg-held-wash text-held-ink" },
  funded: { label: "Funded", cls: "bg-paid-wash text-paid-ink" },
  completed: { label: "Paid out", cls: "bg-paid-wash text-paid-ink" },
};

const dateFmt = (d: Date | string) =>
  new Date(d).toLocaleDateString("en-NG", { day: "numeric", month: "short" });

export default async function WalletPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  await dbConnect();
  const [myCauses, myDonations] = await Promise.all([
    Cause.find({ organizer: user._id }).sort({ createdAt: -1 }).lean(),
    Donation.find({ donor: user._id })
      .sort({ createdAt: -1 })
      .populate<{ cause: { _id: unknown; title: string; slug: string } }>("cause")
      .lean(),
  ]);
  const payouts = await Disbursement.find({ cause: { $in: myCauses.map((c) => c._id) } })
    .sort({ createdAt: -1 })
    .lean();

  const totalEscrow = myCauses.reduce((s, c) => s + c.escrowBalance, 0);
  const totalGiven = myDonations.reduce((s, d) => s + d.amount, 0);
  const totalToCauses = myDonations.reduce((s, d) => s + (d.net ?? d.amount), 0);
  const totalPaidOut = payouts.reduce((s, p) => s + p.amount, 0);
  const isOrganizer = myCauses.length > 0;

  /* ------------------------------ managing ------------------------------ */
  const manage =
    myCauses.length === 0 ? (
      <Empty
        title="No causes yet"
        line="Start one: say what is needed and name the provider who should be paid."
        href="/create"
        cta="Start a cause"
      />
    ) : (
      <div>
        {myCauses.map((c) => {
          const st = STATUS[c.status] ?? STATUS.live;
          const paid = payouts.filter((p) => String(p.cause) === String(c._id));
          return (
            <section key={String(c._id)} className="border-b border-line px-4 py-5">
              <div className="flex items-start justify-between gap-3">
                <Link href={`/cause/${c.slug}`} className="min-w-0 text-[16px] font-semibold leading-snug hover:underline">
                  {c.title}
                </Link>
                <span className={`shrink-0 rounded-[4px] px-2 py-0.5 text-[12.5px] font-medium ${st.cls}`}>{st.label}</span>
              </div>
              <p className="figures mt-0.5 text-meta text-muted">
                {c.donorCount} {c.donorCount === 1 ? "giver" : "givers"}
              </p>

              <div className="mt-3">
                <BudgetStrip
                  goal={c.goal}
                  raised={c.raised}
                  escrow={c.escrowBalance}
                  budget={c.budget.map((b) => ({ label: b.label, amount: b.amount, spent: b.spent ?? 0, vendor: b.vendor?.name ?? "" }))}
                />
              </div>

              {c.status !== "completed" && c.escrowBalance > 0 ? (
                <DisburseForm
                  causeId={String(c._id)}
                  escrow={c.escrowBalance}
                  causeTitle={c.title}
                  items={c.budget.map((b) => ({
                    label: b.label,
                    remaining: b.amount - b.spent,
                    vendor: b.vendor.name,
                    rrr: b.rrr ?? null,
                    rrrStudent: b.rrrStudent ?? null,
                    rrrMatric: b.rrrMatric ?? null,
                  }))}
                />
              ) : null}

              {paid.length > 0 && (
                <div className="mt-4">
                  <h3 className="text-[14px] font-medium text-ink-2">Payments made</h3>
                  <ul className="mt-1.5 divide-y divide-line">
                    {paid.map((p) => (
                      <li key={String(p._id)} className="figures flex items-baseline justify-between gap-3 py-2 text-[14px]">
                        <span className="min-w-0">
                          <span className="block truncate">{p.vendorName}</span>
                          <span className="block text-meta text-muted">
                            Invoice {p.invoiceNo}, {dateFmt(p.createdAt)}
                          </span>
                        </span>
                        <span className="amount shrink-0 font-semibold text-paid-ink">{naira(p.amount)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          );
        })}
      </div>
    );

  /* ------------------------------- giving ------------------------------- */
  const give =
    myDonations.length === 0 ? (
      <Empty
        title="Nothing given yet"
        line="When you give, each payment from your gift comes back to you here and in your alerts."
        href="/explore"
        cta="Find a cause"
      />
    ) : (
      <div>
        <ul>
          {myDonations.map((d) => {
            const net = d.net ?? d.amount;
            const upkeep = d.upkeep ?? 0;
            return (
              <li key={String(d._id)} className="border-b border-line">
                <Link
                  href={`/cause/${d.cause?.slug ?? ""}`}
                  className="figures grid grid-cols-[1fr_auto] gap-x-4 px-4 py-3.5 transition-colors hover:bg-wash"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[15px] font-medium">{d.cause?.title ?? "Cause"}</span>
                    <span className="block text-meta text-muted">
                      {dateFmt(d.createdAt)}
                      {d.anonymous ? ", given anonymously" : ""}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="amount block text-[15px] font-semibold">{naira(d.amount)}</span>
                    <span className="block text-meta text-muted">
                      {naira(net)} to escrow{upkeep > 0 ? `, ${naira(upkeep)} upkeep` : ""}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="figures px-4 py-4 text-[14px] text-ink-2">
          {naira(totalGiven)} given in total. <span className="font-medium text-ink">{naira(totalToCauses)}</span> reached the causes; the rest was upkeep, capped at {naira(5000)} per cause.
        </p>
      </div>
    );

  return (
    <div>
      <header className="sticky top-0 z-20 flex h-[57px] items-center border-b border-line bg-paper/90 px-4 backdrop-blur-md">
        <div>
          <h1 className="text-[20px] font-semibold leading-tight">Wallet</h1>
          <p className="text-meta leading-tight text-muted">@{user.handle}</p>
        </div>
      </header>

      {/* the one number that matters, which depends on who is asking */}
      <section className="border-b border-line px-4 pb-5 pt-6">
        <p className="text-[14px] text-ink-2">
          {isOrganizer ? "Held in escrow for your causes" : "You have given"}
        </p>
        <p className={`amount mt-1.5 text-[44px] font-semibold leading-none tracking-[-0.025em] ${isOrganizer ? "text-held-ink" : ""}`}>
          {naira(isOrganizer ? totalEscrow : totalGiven)}
        </p>
        <p className="mt-3 max-w-[46ch] text-[14.5px] leading-relaxed text-ink-2">
          {isOrganizer ? (
            <>
              <span className="font-medium text-ink">There is no withdraw button, and that is the point.</span>{" "}
              This money can only be paid to the providers in each cause&rsquo;s published budget, and every giver is told when it moves.
            </>
          ) : (
            <>
              <span className="font-medium text-ink">{naira(totalToCauses)} of it reached the causes.</span>{" "}
              None of it can be withdrawn as cash. It is paid to the providers named in each budget, and you get a receipt for your share of every payment.
            </>
          )}
        </p>

        <dl className="figures mt-5 divide-y divide-line border-y border-line text-[14.5px]">
          {(isOrganizer
            ? [
                ["Paid to providers", naira(totalPaidOut)],
                ["You have given", naira(totalGiven)],
                ["You can raise up to", naira(user.raiseLimit)],
              ]
            : [
                ["Reached causes", naira(totalToCauses)],
                ["Causes you back", String(new Set(myDonations.map((d) => String(d.cause?._id ?? d.cause))).size)],
                ["You can raise up to", naira(user.raiseLimit)],
              ]
          ).map(([k, v]) => (
            <div key={k} className="flex items-baseline justify-between py-2.5">
              <dt className="text-ink-2">{k}</dt>
              <dd className="amount font-medium">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <WalletTabs
        manageLabel={`Managing${myCauses.length ? ` ${myCauses.length}` : ""}`}
        giveLabel={`Giving${myDonations.length ? ` ${myDonations.length}` : ""}`}
        manage={manage}
        give={give}
      />
    </div>
  );
}

function Empty({ title, line, href, cta }: { title: string; line: string; href: string; cta: string }) {
  return (
    <div className="px-8 py-12 text-center">
      <p className="text-[17px] font-semibold">{title}</p>
      <p className="mx-auto mt-1 max-w-[36ch] text-[14.5px] text-ink-2">{line}</p>
      <Link href={href} className="mt-4 inline-block rounded-full bg-indigo px-5 py-2 text-[15px] font-semibold text-on-indigo hover:bg-indigo-hover">
        {cta}
      </Link>
    </div>
  );
}
