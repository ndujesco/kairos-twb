"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Avatar from "./Avatar";
import BellBadge from "./BellBadge";
import ThemeToggle from "./ThemeToggle";
import KairosMark from "./KairosMark";
import NavIcon from "./NavIcon";

const NAV = [
  { href: "/", label: "Home", icon: "Home" },
  { href: "/explore", label: "Explore", icon: "Explore" },
  { href: "/notifications", label: "Alerts", icon: "Alerts" },
  { href: "/wallet", label: "Wallet", icon: "Wallet" },
  { href: "/profile", label: "Profile", icon: "Profile" },
];

export default function Sidebar({
  unread = 0,
  user,
}: {
  unread?: number;
  user?: { name: string; handle: string; avatarColor: string } | null;
}) {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-30 hidden h-dvh w-[88px] shrink-0 flex-col justify-between px-3 py-3 sm:flex xl:w-[260px]">
      <div>
        <Link
          href="/"
          className="mb-4 flex h-12 items-center gap-2.5 rounded-full px-3 text-ink transition-colors hover:bg-wash xl:w-fit xl:pr-5"
          aria-label="Kairos home"
        >
          <KairosMark size={28} sand />
          <span className="hidden text-[21px] font-bold tracking-[-0.02em] xl:block">Kairos</span>
        </Link>

        <nav aria-label="Main navigation" className="flex flex-col items-start gap-0.5">
          {NAV.map((item) => {
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-label={item.label}
                aria-current={active ? "page" : undefined}
                className={`flex max-w-full items-center gap-4 rounded-full px-3 py-2.5 text-[19px] transition-colors hover:bg-wash xl:pr-6 ${
                  active ? "font-semibold text-ink" : "text-ink-2"
                }`}
              >
                <span className="relative">
                  <NavIcon name={item.icon} active={active} />
                  {item.icon === "Alerts" && (
                    <BellBadge
                      count={unread}
                      className="absolute -right-2 -top-1.5 h-[18px] min-w-[18px] px-1 text-[11px]"
                    />
                  )}
                </span>
                <span className="hidden xl:block">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <Link
          href={user ? "/create" : "/login"}
          aria-label={user ? "Start a cause" : "Sign in"}
          className="mt-6 flex h-[50px] w-[50px] items-center justify-center rounded-full bg-indigo text-[16px] font-semibold text-on-indigo transition-colors hover:bg-indigo-hover xl:w-[88%]"
        >
          <span className="hidden xl:block">{user ? "Start a cause" : "Sign in"}</span>
          <span className="xl:hidden">
            <NavIcon name="Create" />
          </span>
        </Link>
      </div>

      <div className="space-y-1 pb-1">
        <ThemeToggle />
        {user && (
          <details className="relative">
            <summary
              className="flex cursor-pointer list-none items-center gap-3 rounded-full p-2 transition-colors hover:bg-wash"
              aria-label="Account menu"
            >
              <Avatar name={user.name} color={user.avatarColor} />
              <span className="hidden min-w-0 flex-1 xl:block">
                <span className="block truncate text-[15px] font-semibold">{user.name}</span>
                <span className="block truncate text-[14px] text-muted">@{user.handle}</span>
              </span>
            </summary>
            <div className="absolute bottom-full left-0 z-30 mb-2 w-60 overflow-hidden rounded-[10px] border border-line bg-paper py-1 shadow-[var(--lift)]">
              <Link href={`/profile/${user.handle}`} className="block px-4 py-3 text-[15px] font-medium hover:bg-wash">
                Your profile
              </Link>
              <form action="/api/auth/logout" method="POST">
                <button className="w-full px-4 py-3 text-left text-[15px] font-medium hover:bg-wash">
                  Sign out of @{user.handle}
                </button>
              </form>
            </div>
          </details>
        )}
      </div>
    </header>
  );
}
