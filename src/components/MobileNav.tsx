"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Avatar from "./Avatar";
import BellBadge from "./BellBadge";
import KairosMark from "./KairosMark";
import NavIcon from "./NavIcon";
import ThemeToggle from "./ThemeToggle";

const TABS = [
  { href: "/", label: "Home", icon: "Home" },
  { href: "/explore", label: "Explore", icon: "Explore" },
  { href: "/notifications", label: "Alerts", icon: "Alerts" },
  { href: "/wallet", label: "Wallet", icon: "Wallet" },
];

export function MobileTopBar({
  user,
}: {
  user?: { name: string; handle: string; avatarColor: string } | null;
}) {
  return (
    <div className="relative flex h-[54px] items-center justify-between border-b border-line px-4 sm:hidden">
      {user ? (
        <Link href={`/profile/${user.handle}`} aria-label="Your profile">
          <Avatar name={user.name} color={user.avatarColor} size={8} />
        </Link>
      ) : (
        <Link href="/login" className="text-[15px] font-semibold text-indigo">
          Sign in
        </Link>
      )}
      <Link href="/" aria-label="Kairos home" className="absolute left-1/2 -translate-x-1/2 text-ink">
        <KairosMark size={26} sand />
      </Link>
      <ThemeToggle compact />
    </div>
  );
}

export default function MobileNav({ unread = 0 }: { unread?: number }) {
  const pathname = usePathname();
  return (
    <>
      {pathname !== "/create" && (
        <Link
          href="/create"
          aria-label="Start a cause"
          className="fixed bottom-[78px] right-4 z-20 flex h-14 w-14 items-center justify-center rounded-full bg-indigo text-on-indigo shadow-[var(--lift)] sm:hidden"
        >
          <NavIcon name="Create" className="h-6 w-6" />
        </Link>
      )}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-20 grid h-[calc(60px+env(safe-area-inset-bottom))] grid-cols-4 border-t border-line bg-paper pb-[env(safe-area-inset-bottom)] sm:hidden"
      >
        {TABS.map((t) => {
          const active = t.href === "/" ? pathname === "/" : pathname.startsWith(t.href);
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={active ? "page" : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] ${active ? "font-semibold text-ink" : "text-muted"}`}
            >
              <span className="relative">
                <NavIcon name={t.icon} active={active} className="h-[22px] w-[22px]" />
                {t.icon === "Alerts" && (
                  <BellBadge count={unread} className="absolute -right-2.5 -top-1 h-[16px] min-w-[16px] px-1 text-[10px]" />
                )}
              </span>
              {t.label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
