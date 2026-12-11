import { redirect } from "next/navigation";
import Link from "next/link";
import { dbConnect } from "@/lib/db";
import { Cause, type IUser } from "@/lib/models";
import { getSessionUser } from "@/lib/session";
import { toCardData } from "@/lib/serialize";
import CauseCard from "@/components/CauseCard";
import NavIcon from "@/components/NavIcon";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Explore causes",
  description:
    "Browse verified causes on Kairos - medical, education, food and shelter, emergencies, and community projects across Nigeria.",
  alternates: { canonical: "/explore" },
};

const CATEGORIES = ["All", "Medical", "Prison Outreach", "Education", "Food & Shelter", "Emergency", "Community"];

export default async function ExplorePage(props: {
  searchParams: Promise<{ c?: string; q?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const { c = "All", q = "" } = await props.searchParams;

  await dbConnect();
  const filter: Record<string, unknown> = {};
  if (c !== "All") filter.category = c;
  if (q) {
    // search for the words typed, not a pattern: "(" or "*" must not break the page
    const safe = new RegExp(q.slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ title: safe }, { summary: safe }];
  }

  const causes = await Cause.find(filter)
    .sort({ donorCount: -1 })
    .populate<{ organizer: IUser }>("organizer")
    .lean();

  return (
    <div>
      <div className="sticky top-0 z-10 border-b border-line bg-paper/90 backdrop-blur-md">
        <h1 className="hidden px-4 pt-3.5 text-[20px] font-semibold sm:block">Explore</h1>
        <form className="px-4 pt-3" action="/explore" method="GET" role="search">
          {c !== "All" && <input type="hidden" name="c" value={c} />}
          <label className="flex items-center gap-2.5 rounded-full bg-wash px-4 focus-within:bg-paper focus-within:ring-1 focus-within:ring-indigo">
            <NavIcon name="Explore" className="h-[18px] w-[18px] text-muted" />
            <input
              name="q"
              defaultValue={q}
              placeholder="Search by need, place or provider"
              aria-label="Search causes"
              className="w-full bg-transparent py-2.5 text-[15px] outline-none placeholder:text-muted"
            />
          </label>
        </form>
        <nav className="flex gap-1.5 overflow-x-auto px-4 py-3" aria-label="Categories">
          {CATEGORIES.map((cat) => {
            const on = c === cat;
            return (
              <Link
                key={cat}
                href={`/explore?c=${encodeURIComponent(cat)}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
                aria-current={on ? "page" : undefined}
                className={`shrink-0 rounded-[6px] border px-3 py-1.5 text-[14px] transition-colors ${
                  on ? "border-ink bg-ink font-medium text-paper" : "border-line-strong text-ink-2 hover:bg-wash"
                }`}
              >
                {cat}
              </Link>
            );
          })}
        </nav>
      </div>

      <p className="figures border-b border-line px-4 py-2.5 text-meta text-muted">
        {causes.length} {causes.length === 1 ? "cause" : "causes"}
        {q ? ` matching “${q}”` : ""}
        {c !== "All" ? ` in ${c}` : ""}
      </p>

      {causes.map((cause) => (
        <CauseCard key={String(cause._id)} cause={toCardData(cause, String(user._id))} />
      ))}
      {causes.length === 0 && (
        <div className="px-8 py-14 text-center">
          <p className="text-[17px] font-semibold">Nothing matches that</p>
          <p className="mt-1 text-[14.5px] text-ink-2">Try a place, a provider or a shorter word, or browse all causes.</p>
          <Link href="/explore" className="mt-3 inline-block text-[15px] font-medium text-indigo hover:underline">
            Show all causes
          </Link>
        </div>
      )}
    </div>
  );
}
