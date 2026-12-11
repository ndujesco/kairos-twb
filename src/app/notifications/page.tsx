import Link from "next/link";
import { redirect } from "next/navigation";
import { dbConnect } from "@/lib/db";
import { Notification } from "@/lib/models";
import { getSessionUser } from "@/lib/session";
import { naira, timeAgo } from "@/lib/format";
import NavIcon from "@/components/NavIcon";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Alerts",
  robots: { index: false },
};

export default async function NotificationsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  await dbConnect();
  const items = await Notification.find({ user: user._id }).sort({ createdAt: -1 }).limit(50).lean();
  // mark as read once seen
  await Notification.updateMany({ user: user._id, read: false }, { $set: { read: true } });

  return (
    <div>
      <div className="sticky top-0 z-10 border-b border-line bg-paper/90 px-4 py-3.5 backdrop-blur-md">
        <h1 className="text-[20px] font-semibold">Alerts</h1>
      </div>

      {items.length === 0 && (
        <div className="px-8 py-16 text-center">
          <p className="text-[17px] font-semibold">No alerts yet</p>
          <p className="mx-auto mt-1 max-w-[38ch] text-[14.5px] text-ink-2">
            When money you gave is paid to a provider, the alert and your share of the receipt arrive here.
          </p>
          <Link href="/explore" className="mt-4 inline-block rounded-full bg-indigo px-5 py-2 text-[15px] font-semibold text-on-indigo">
            Find a cause
          </Link>
        </div>
      )}

      <ol>
        {items.map((n) => {
          const kind = KINDS[n.type] ?? KINDS.default;
          return (
            <li key={String(n._id)} className="border-b border-line">
              <Link href={`/cause/${n.causeSlug}`} className="grid grid-cols-[32px_1fr] gap-x-3 px-4 py-4 transition-colors hover:bg-wash">
                <span className={`pt-0.5 ${kind.cls}`}>
                  <NavIcon name={kind.icon} className="h-[22px] w-[22px]" />
                </span>
                <div className="min-w-0">
                  <p className="flex items-baseline justify-between gap-3">
                    <span className="font-semibold">{n.title}</span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      {!n.read && (
                        <span className="h-2 w-2 rounded-full bg-indigo">
                          <span className="sr-only">New</span>
                        </span>
                      )}
                      <time className="text-meta text-muted" dateTime={new Date(n.createdAt).toISOString()}>
                        {timeAgo(n.createdAt)}
                      </time>
                    </span>
                  </p>
                  <p className="mt-0.5 text-[14.5px] text-ink-2">{n.body}</p>

                  {n.type === "money_moved" && n.detail?.yourShare != null && (
                    <div className="receipt-edge mt-3 bg-wash px-4 pt-3.5">
                      <p className="text-[13.5px] text-ink-2">Your share of this payment</p>
                      <p className="figures mt-1 flex flex-wrap items-baseline gap-x-2">
                        <span className="amount text-[30px] font-semibold leading-none text-paid-ink">{naira(n.detail.yourShare)}</span>
                        <span className="text-[14px] text-ink-2">of your {naira(n.detail.yourDonation ?? 0)}</span>
                      </p>
                      <dl className="figures mt-3 space-y-1 text-[14px]">
                        <Row k="Paid to" v={n.detail.vendor ?? ""} />
                        <Row k="Invoice" v={n.detail.invoiceNo ?? ""} />
                        <Row k="Your share" v={`${n.detail.pct}% of your gift`} />
                        <Row k="Whole payment" v={naira(n.detail.totalPaid ?? 0)} />
                      </dl>
                      <p className="mt-3 border-t border-dashed border-line-strong pt-2.5 text-[14px] font-medium text-indigo">
                        See the receipt on the cause page
                      </p>
                    </div>
                  )}
                </div>
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/* Icons take the colour of what happened to the money. */
const KINDS: Record<string, { icon: string; cls: string }> = {
  money_moved: { icon: "Send", cls: "text-paid" },
  donation_received: { icon: "Lock", cls: "text-held" },
  milestone: { icon: "Flag", cls: "text-ink" },
  vouch: { icon: "Vouch", cls: "text-indigo" },
  default: { icon: "Alerts", cls: "text-muted" },
};

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="shrink-0 text-ink-2">{k}</dt>
      <dd className="text-right">{v}</dd>
    </div>
  );
}
