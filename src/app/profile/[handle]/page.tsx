import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { dbConnect } from "@/lib/db";
import { Cause, Donation, User, type IUser } from "@/lib/models";
import { getSessionUser } from "@/lib/session";
import { naira } from "@/lib/format";
import Avatar from "@/components/Avatar";
import VerifiedBadge from "@/components/VerifiedBadge";
import CauseCard from "@/components/CauseCard";
import NavIcon from "@/components/NavIcon";
import { toCardData } from "@/lib/serialize";

export const dynamic = "force-dynamic";

export async function generateMetadata(props: { params: Promise<{ handle: string }> }) {
  const { handle } = await props.params;
  await dbConnect();
  const user = await User.findOne({ handle }).lean();
  if (!user) return { title: "Profile not found" };
  return {
    title: `${user.name} (@${user.handle})`,
    description: user.bio ?? `${user.name} on Kairos - every cause, budget and payment on the record.`,
    alternates: { canonical: `/profile/${user.handle}` },
    openGraph: {
      type: "profile",
      siteName: "Kairos",
      title: `${user.name} (@${user.handle}) · Kairos`,
      description: user.bio ?? `${user.name} on Kairos - every cause, budget and payment on the record.`,
      url: `/profile/${user.handle}`,
    },
    twitter: {
      card: "summary_large_image",
      title: `${user.name} (@${user.handle}) · Kairos`,
      description: user.bio ?? `${user.name} on Kairos - every cause, budget and payment on the record.`,
    },
  };
}

export default async function ProfilePage(props: { params: Promise<{ handle: string }> }) {
  const viewer = await getSessionUser();
  if (!viewer) redirect("/login");

  const { handle } = await props.params;
  await dbConnect();
  const user = await User.findOne({ handle }).lean();
  if (!user) notFound();

  const [causes, donations] = await Promise.all([
    Cause.find({ organizer: user._id })
      .sort({ createdAt: -1 })
      .populate<{ organizer: IUser }>("organizer")
      .lean(),
    Donation.find({ donor: user._id }).lean(),
  ]);

  const totalGiven = donations.reduce((s, d) => s + d.amount, 0);
  const totalRaised = causes.reduce((s, c) => s + c.raised, 0);

  const isMe = String(user._id) === String(viewer._id);
  const since = new Date(user.createdAt).toLocaleDateString("en-NG", { month: "long", year: "numeric" });
  const record: [string, string][] = [
    ["Causes organised", String(causes.length)],
    ["Completed", String(user.completedCauses ?? 0)],
    ["Raised for causes", naira(totalRaised)],
    ["Given", naira(totalGiven)],
  ];

  return (
    <div>
      <div className="sticky top-0 z-10 flex h-[57px] items-center gap-4 border-b border-line bg-paper/90 px-2 backdrop-blur-md">
        <Link href="/" aria-label="Back to home" className="rounded-full p-2 text-ink hover:bg-wash">
          <NavIcon name="Back" className="h-5 w-5" />
        </Link>
        <div className="min-w-0">
          <h1 className="truncate text-[17px] font-semibold leading-tight">{user.name}</h1>
          <p className="figures text-meta leading-tight text-muted">
            {causes.length} {causes.length === 1 ? "cause" : "causes"}
          </p>
        </div>
      </div>

      <section className="border-b border-line px-4 pb-5 pt-6">
        <div className="flex items-start justify-between gap-4">
          <Avatar name={user.name} color={user.avatarColor} size={18} square={user.role === "ngo"} />
          {isMe && (
            <form action="/api/auth/logout" method="POST">
              <button type="submit" className="rounded-full border border-line-strong px-4 py-1.5 text-[14px] font-medium text-ink-2 transition-colors hover:bg-wash">
                Sign out
              </button>
            </form>
          )}
        </div>
        <p className="mt-3 flex flex-wrap items-center gap-x-1.5 text-[22px] font-semibold leading-tight tracking-[-0.02em]">
          {user.name}
          {user.verified?.identity && <VerifiedBadge />}
          {user.role === "ngo" && (
            <span className="rounded-[4px] bg-wash px-1.5 py-0.5 text-[12.5px] font-medium tracking-normal text-ink-2">NGO</span>
          )}
        </p>
        <p className="text-[15px] text-muted">@{user.handle}</p>
        {user.bio && <p className="voice mt-3 max-w-[56ch] text-[16px]">{user.bio}</p>}
        <p className="mt-3 text-meta text-ink-2">
          {user.verified?.identity ? "Identity verified. " : ""}On Kairos since {since}.
        </p>

        <dl className="figures mt-5 grid grid-cols-2 gap-x-6 border-t border-line sm:grid-cols-4">
          {record.map(([k, v]) => (
            <div key={k} className="border-b border-line py-2.5 sm:border-b-0">
              <dt className="text-meta text-ink-2">{k}</dt>
              <dd className="amount mt-0.5 text-[17px] font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <h2 className="border-b border-line px-4 py-3 text-[16px] font-semibold">
        {isMe ? "Your causes" : `Causes by ${user.name.split(" ")[0]}`}
      </h2>

      {causes.map((c) => (
        <CauseCard key={String(c._id)} cause={toCardData(c, String(viewer._id))} />
      ))}
      {causes.length === 0 && (
        <p className="px-8 py-12 text-center text-[14.5px] text-ink-2">
          {isMe ? "You have not started a cause yet." : "No causes organised yet."}
        </p>
      )}
    </div>
  );
}
