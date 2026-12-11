import Link from "next/link";
import { notFound } from "next/navigation";
import { dbConnect } from "@/lib/db";
import {
  Cause,
  Comment,
  Disbursement,
  Donation,
  type IUser,
} from "@/lib/models";
import { getSessionUser } from "@/lib/session";
import { naira, timeAgo } from "@/lib/format";
import Avatar from "@/components/Avatar";
import VerifiedBadge from "@/components/VerifiedBadge";
import BudgetStrip from "@/components/BudgetStrip";
import NavIcon from "@/components/NavIcon";
import CauseActions from "./CauseActions";
import NoPersonalAccounts from "@/components/NoPersonalAccounts";
import EvidenceViewer from "@/components/EvidenceViewer";
import EvidenceUpload from "@/components/EvidenceUpload";
import CommentForm from "./CommentForm";

export const dynamic = "force-dynamic";

export async function generateMetadata(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  await dbConnect();
  const cause = await Cause.findOne({ slug })
    .populate<{ organizer: IUser }>("organizer")
    .lean();
  if (!cause) return { title: "Cause not found" };

  const pct = Math.min(
    100,
    Math.round((cause.raised / Math.max(cause.goal, 1)) * 100),
  );
  const naira = (n: number) => "₦" + n.toLocaleString("en-NG");
  const remaining = Math.max(0, cause.goal - cause.raised);
  const vendor = cause.budget?.[0]?.vendor?.name;

  /* A preview has about two lines before it is cut. Lead with the state of the
     cause, then the one fact that separates this from an account number in a
     WhatsApp message: the money has a named destination that is not the person
     asking. The story is already in the title and the image. */
  const progress =
    pct >= 100
      ? `Fully funded at ${naira(cause.goal)}.`
      : `${naira(cause.raised)} of ${naira(cause.goal)} raised, ${naira(remaining)} to go.`;
  const proof = vendor
    ? `Held in escrow and paid straight to ${vendor}, never to the organiser.`
    : "Held in escrow and paid straight to verified vendors, never to the organiser.";
  const description = `${progress} ${proof} Every donor gets a receipt for their exact share.`;

  return {
    title: cause.title,
    description,
    alternates: { canonical: `/cause/${cause.slug}` },
    openGraph: {
      type: "article",
      siteName: "Kairos",
      title: cause.title,
      description,
      url: `/cause/${cause.slug}`,
    },
    twitter: {
      card: "summary_large_image",
      title: cause.title,
      description,
    },
    other: { "og:image:alt": `${cause.title} on Kairos - ${progress}` },
  };
}

export default async function CausePage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  const viewer = await getSessionUser();

  await dbConnect();
  const cause = await Cause.findOne({ slug })
    .populate<{ organizer: IUser }>("organizer")
    .lean();
  if (!cause) notFound();

  const [donations, disbursements, comments] = await Promise.all([
    Donation.find({ cause: cause._id })
      .sort({ createdAt: -1 })
      .populate<{ donor: IUser }>("donor")
      .lean(),
    Disbursement.find({ cause: cause._id }).sort({ createdAt: -1 }).lean(),
    Comment.find({ cause: cause._id })
      .sort({ createdAt: -1 })
      .populate<{ author: IUser }>("author")
      .lean(),
  ]);

  const isOwner = Boolean(viewer) && String(cause.organizer._id) === String(viewer!._id);
  const org = cause.organizer;
  const paidTotal = cause.budget.reduce((n, b) => n + Math.min(b.spent ?? 0, b.amount), 0);
  const dateFmt = (d: Date | string) =>
    new Date(d).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" });

  // the money story as one public ledger, newest first
  const ledger = [
    ...donations.map((d) => ({
      kind: "in" as const,
      at: new Date(d.createdAt),
      label: d.anonymous ? "Anonymous gift" : d.donor ? `Gift from @${d.donor.handle}` : "Gift",
      detail: "into escrow",
      amount: d.amount,
    })),
    ...disbursements.map((d) => ({
      kind: "out" as const,
      at: new Date(d.createdAt),
      label: `Paid to ${d.vendorName}`,
      detail: `${d.budgetLabel}, invoice ${d.invoiceNo}`,
      amount: d.amount,
    })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());

  return (
    <div className="pb-10">
      <div className="sticky top-0 z-10 flex items-center gap-4 border-b border-line bg-paper/90 px-2 py-2 backdrop-blur-md">
        <Link href="/" className="rounded-full p-2 text-ink hover:bg-wash" aria-label="Back to the feed">
          <NavIcon name="Back" className="h-5 w-5" />
        </Link>
        <div className="min-w-0">
          <p className="truncate text-[16px] font-semibold leading-tight">{cause.title}</p>
          <p className="figures text-meta text-muted">
            {cause.donorCount} {cause.donorCount === 1 ? "giver" : "givers"}, {cause.vouches?.length ?? 0} vouching
          </p>
        </div>
      </div>

      <header className="px-4 pt-5">
        <div className="flex items-center gap-3">
          <Link href={`/profile/${org.handle}`}>
            <Avatar name={org.name} color={org.avatarColor} size={11} square={org.role === "ngo"} />
          </Link>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="flex items-center gap-1.5 font-semibold">
              <Link href={`/profile/${org.handle}`} className="truncate hover:underline">{org.name}</Link>
              {org.verified?.identity && <VerifiedBadge />}
              {org.role === "ngo" && (
                <span className="rounded-[4px] border border-line-strong px-1 text-[11.5px] font-medium text-ink-2">NGO</span>
              )}
            </p>
            <p className="mt-0.5 text-[14px] text-muted">
              @{org.handle}, organising
            </p>
          </div>
          <StatusMark status={cause.status} />
        </div>

        <h1 className="mt-5 text-[27px] font-semibold leading-[1.15] tracking-[-0.02em]">{cause.title}</h1>
        <p className="mt-2 text-[14px] text-muted">
          {cause.category}, published {dateFmt(cause.createdAt)}
        </p>

        <div className="voice mt-5 space-y-4 text-[16.5px] text-ink">
          {cause.story.split(/\n\s*\n/).map((para, i) => (
            <p key={i} className="whitespace-pre-line">{para}</p>
          ))}
        </div>
      </header>

      {/* the money */}
      <section className="mx-4 mt-8 border-t border-ink pt-5" aria-labelledby="money">
        <h2 id="money" className="sr-only">The money</h2>
        <p className="figures flex flex-wrap items-baseline gap-x-2">
          <span className="amount text-[38px] font-semibold leading-none tracking-[-0.02em]">{naira(cause.raised)}</span>
          <span className="text-[15px] text-ink-2">raised of {naira(cause.goal)}</span>
        </p>
        <div className="mt-4">
          <BudgetStrip goal={cause.goal} raised={cause.raised} escrow={cause.escrowBalance} budget={cause.budget.map((b) => ({ label: b.label, amount: b.amount, spent: b.spent ?? 0, vendor: b.vendor?.name ?? "" }))} size="page" />
        </div>
        {!viewer && (
          <p className="mt-4 rounded-[10px] bg-wash px-3.5 py-3 text-[14px] leading-relaxed text-ink-2">
            You are not signed in, so your gift will be anonymous: your name will not appear on the ledger.{" "}
            <Link href={`/login?next=${encodeURIComponent(`/cause/${cause.slug}`)}`} className="font-semibold text-indigo hover:underline">
              Sign in
            </Link>{" "}
            to get your own receipts and payment alerts.
          </p>
        )}
        <CauseActions
          causeId={String(cause._id)}
          causeTitle={cause.title}
          slug={cause.slug}
          completed={cause.status === "completed"}
          remaining={Math.max(0, cause.goal - cause.raised)}
          upkeepTaken={cause.upkeepTaken ?? 0}
          guest={!viewer}
          isOwner={isOwner}
        />
        {!isOwner && <NoPersonalAccounts where="cause" className="mt-4" />}
      </section>

      {/* the published budget */}
      <Section id="budget" title="Where every naira goes" note="Published before the first gift. Each line can only be paid to the provider named on it.">
        <ul className="divide-y divide-line border-y border-line">
          {cause.budget.map((b, i) => {
            const spent = Math.min(b.spent ?? 0, b.amount);
            const done = spent >= b.amount;
            return (
              <li key={i} className="py-3.5">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-medium">{b.label}</p>
                  <p className="amount shrink-0 text-[16px] font-semibold">{naira(b.amount)}</p>
                </div>
                <p className="mt-0.5 text-[14px] text-ink-2">
                  Paid only to <span className="font-medium text-ink">{b.vendor.name}</span>{" "}
                  <span className="figures text-muted">{b.vendor.account}</span>
                </p>
                <div className="mt-2.5 flex items-center gap-3">
                  <span className="flex h-1.5 flex-1 overflow-hidden rounded-[2px] bg-line" aria-hidden="true">
                    <span className="bg-paid" style={{ width: `${(spent / b.amount) * 100}%` }} />
                  </span>
                  <span className={`figures shrink-0 text-meta ${done ? "font-medium text-paid-ink" : "text-muted"}`}>
                    {done ? "Paid in full" : spent > 0 ? `${naira(spent)} paid` : "Not paid yet"}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
        <p className="figures mt-3 flex justify-between text-[14px]">
          <span className="text-ink-2">Total budget</span>
          <span className="amount font-semibold">{naira(cause.goal)}</span>
        </p>
        <p className="mt-3 text-[14px] text-ink-2">
          The organiser has no withdraw button. Money leaves escrow only as a payment to one of these providers.
        </p>
      </Section>

      {/* receipts */}
      {disbursements.length > 0 && (
        <Section id="receipts" title="Receipts" note={`${naira(paidTotal)} paid so far, each to a provider named above.`}>
          <div className="space-y-4">
            {disbursements.map((d) => (
              <article key={String(d._id)} className="receipt-edge bg-wash px-4 pt-4">
                <div className="flex items-baseline justify-between text-meta text-muted">
                  <span>Payment from escrow</span>
                  <time dateTime={new Date(d.createdAt).toISOString()}>{dateFmt(d.createdAt)}</time>
                </div>
                <dl className="figures mt-3 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-[14px]">
                  <dt className="text-ink-2">Paid to</dt>
                  <dd className="text-right font-medium">{d.vendorName}</dd>
                  <dt className="text-ink-2">For</dt>
                  <dd className="text-right">{d.budgetLabel}</dd>
                  <dt className="text-ink-2">Invoice</dt>
                  <dd className="text-right">{d.invoiceNo}</dd>
                  <dt className="text-ink-2">Account</dt>
                  <dd className="text-right">{d.vendorAccount}</dd>
                </dl>
                <div className="mt-3 flex items-baseline justify-between border-t border-dashed border-line-strong pt-3">
                  <span className="text-[14px] font-medium">Amount</span>
                  <span className="amount text-[22px] font-semibold text-paid-ink">{naira(d.amount)}</span>
                </div>
                {d.note && <p className="voice mt-2 text-[14px] text-ink-2">{d.note}</p>}
              </article>
            ))}
          </div>
        </Section>
      )}

      {/* updates */}
      {cause.updates?.length > 0 && (
        <Section id="updates" title="Updates from the organiser">
          <ol className="space-y-4">
            {cause.updates.map((u, i) => (
              <li key={i} className="border-l-2 border-line-strong pl-4">
                <p className="voice text-[15.5px]">{u.text}</p>
                <p className="mt-1 text-meta text-muted">{dateFmt(u.at)}</p>
              </li>
            ))}
          </ol>
        </Section>
      )}

      {/* documents */}
      <Section id="documents" title="Documents" note="Supplied by the organiser and open to anyone giving.">
        {isOwner && (
          <div className="mb-3">
            <EvidenceUpload causeId={String(cause._id)} existingCount={cause.evidence.filter((e) => e.url).length} />
          </div>
        )}
        <ul className="space-y-2.5 text-[14.5px]">
          {org.verified?.identity && (
            <li className="flex items-start gap-2.5">
              <NavIcon name="Check" className="mt-0.5 h-4 w-4 shrink-0 text-indigo" />
              <span>Organiser&rsquo;s identity on file ({org.verified?.method ?? "NIN"})</span>
            </li>
          )}
          {cause.evidence.map((e, i) => (
            <li key={i} className="flex items-start gap-2.5">
              <NavIcon name="Document" className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
              <span>
                {e.url ? <EvidenceViewer url={e.url} label={e.label} /> : e.label}
                <span className="block text-meta text-muted">
                  {e.kind === "invoice" ? "Bill or quotation" : e.kind === "photo" ? "Photo" : "Document"}
                  {e.url ? "" : ", described by the organiser"}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </Section>

      {/* public ledger */}
      <Section id="ledger" title="Public ledger" note="Every naira into escrow and every payment out of it, newest first.">
        {ledger.length === 0 ? (
          <p className="text-[14px] text-muted">Nothing given yet. The first gift will appear here.</p>
        ) : (
          <table className="figures w-full text-[14px]">
            <tbody>
              {ledger.map((l, i) => (
                <tr key={i} className="border-b border-line last:border-0">
                  <td className="py-2.5 pr-3 align-top">
                    <span className={l.kind === "out" ? "font-medium" : ""}>{l.label}</span>
                    <span className="block text-meta text-muted">
                      {l.detail}, {dateFmt(l.at)}
                    </span>
                  </td>
                  <td className={`amount whitespace-nowrap py-2.5 text-right align-top text-[15px] font-semibold ${l.kind === "in" ? "text-held-ink" : "text-paid-ink"}`}>
                    {l.kind === "in" ? "+" : "\u2212"}
                    {naira(l.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>

      {/* comments */}
      <Section id="comments" title="Comments">
        {viewer && <CommentForm causeId={String(cause._id)} />}
        <ul className="mt-2 divide-y divide-line">
          {comments.map((c) => (
            <li key={String(c._id)} className="flex gap-3 py-3.5">
              <Avatar name={c.author?.name ?? ""} color={c.author?.avatarColor ?? "slate"} size={9} />
              <div className="min-w-0">
                <p className="text-[14px]">
                  <span className="font-semibold">{c.author?.name}</span>{" "}
                  <span className="text-muted">@{c.author?.handle} {timeAgo(c.createdAt)}</span>
                </p>
                <p className="voice mt-0.5 text-[15.5px]">{c.text}</p>
              </div>
            </li>
          ))}
        </ul>
        {comments.length === 0 && (
          <p className="text-[14px] text-muted">No comments yet. A word of support helps the organiser keep going.</p>
        )}
      </Section>
    </div>
  );
}

function Section({
  id,
  title,
  note,
  children,
}: {
  id: string;
  title: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="mx-4 mt-10 scroll-mt-16" aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="text-[19px] font-semibold tracking-[-0.01em]">{title}</h2>
      {note && <p className="mt-1 text-[14px] text-ink-2">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function StatusMark({ status }: { status: string }) {
  if (status === "completed")
    return <span className="rounded-[4px] bg-paid-wash px-2 py-1 text-[13px] font-medium text-paid-ink">Completed</span>;
  if (status === "funded")
    return <span className="rounded-[4px] bg-paid-wash px-2 py-1 text-[13px] font-medium text-paid-ink">Fully funded</span>;
  return <span className="rounded-[4px] bg-held-wash px-2 py-1 text-[13px] font-medium text-held-ink">Raising</span>;
}
