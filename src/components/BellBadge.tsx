"use client";

import { usePathname } from "next/navigation";

/**
 * The unread count on the bell. Client-side on purpose: the root layout is kept
 * across navigation, so a server-rendered badge would stay lit on the very page
 * that just marked everything read.
 */
export default function BellBadge({
  count,
  className = "",
}: {
  count: number;
  className?: string;
}) {
  const path = usePathname();
  if (count <= 0 || path === "/notifications") return null;
  return (
    <span
      className={`figures grid place-items-center rounded-full bg-indigo font-bold leading-none text-on-indigo ring-2 ring-paper ${className}`}
      aria-label={`${count} unread`}
    >
      {count > 9 ? "9+" : count}
    </span>
  );
}
