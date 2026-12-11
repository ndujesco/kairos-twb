import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { dbConnect } from "@/lib/db";
import { Cause } from "@/lib/models";
import { toCardData } from "@/lib/serialize";
import CauseCard from "@/components/CauseCard";
import type { IUser } from "@/lib/models";
import Link from "next/link";
import Avatar from "@/components/Avatar";

export const dynamic = "force-dynamic";

export const metadata = {
  alternates: { canonical: "/" },
};

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ feed?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const latest = (await searchParams).feed === "latest";

  await dbConnect();
  const causes = await Cause.find({})
    .sort(latest ? { createdAt: -1 } : { donorCount: -1, createdAt: -1 })
    .populate<{ organizer: IUser }>("organizer")
    .lean();

  return (
    <div>
      <div className="sticky top-0 z-10 border-b border-line bg-paper/90 backdrop-blur-md">
        <h1 className="hidden px-4 pb-1 pt-3.5 text-[20px] font-semibold tracking-[-0.01em] sm:block">Home</h1>
        <nav className="flex text-[15px]" aria-label="Feed order">
          {[
            { href: "/", label: "For you", active: !latest },
            { href: "/?feed=latest", label: "Latest", active: latest },
          ].map((tab) => (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={tab.active ? "page" : undefined}
              className={`flex flex-1 justify-center pt-3 transition-colors hover:bg-wash ${tab.active ? "font-semibold text-ink" : "text-muted"}`}
            >
              <span className={`relative pb-3 ${tab.active ? "after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:rounded-full after:bg-indigo" : ""}`}>
                {tab.label}
              </span>
            </Link>
          ))}
        </nav>
      </div>

      <div className="flex items-start gap-3 border-b border-line px-4 py-4">
        <Avatar name={user.name} color={user.avatarColor} />
        <div className="min-w-0 flex-1">
          <Link href="/create" className="voice block pt-1 text-[17px] text-muted hover:text-ink-2 sm:pt-1.5 sm:text-[19px]">
            Who needs help, and what exactly will it cost?
          </Link>
          <div className="mt-3 flex items-center justify-between">
            <p className="text-meta text-muted">Write the need, name who gets paid, and publish the budget.</p>
            <Link
              href="/create"
              className="shrink-0 rounded-full bg-indigo px-4 py-1.5 text-[14px] font-semibold text-on-indigo hover:bg-indigo-hover"
            >
              Start a cause
            </Link>
          </div>
        </div>
      </div>

      {causes.map((c) => (
        <CauseCard key={String(c._id)} cause={toCardData(c, String(user._id))} />
      ))}

      {causes.length === 0 && (
        <div className="px-8 py-16 text-center">
          <p className="text-[17px] font-semibold">No causes yet</p>
          <p className="mt-1 text-ink-2">Start the first one: say what is needed and who should be paid.</p>
          <Link href="/create" className="mt-4 inline-block rounded-full bg-indigo px-5 py-2 font-semibold text-on-indigo">
            Start a cause
          </Link>
        </div>
      )}
    </div>
  );
}
