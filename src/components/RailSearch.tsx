"use client";

import { usePathname } from "next/navigation";
import NavIcon from "./NavIcon";

/* Explore has its own search at the top of the page; two would compete. */
export default function RailSearch() {
  if (usePathname() === "/explore") return null;
  return (
    <form
      action="/explore"
      role="search"
      className="flex shrink-0 items-center gap-3 rounded-full border border-transparent bg-wash px-4 py-2.5 text-muted focus-within:border-indigo focus-within:bg-paper"
    >
      <NavIcon name="Explore" className="h-[18px] w-[18px]" />
      <input
        name="q"
        aria-label="Search causes"
        placeholder="Search causes"
        className="w-full min-w-0 bg-transparent text-[15px] text-ink outline-none placeholder:text-muted"
      />
    </form>
  );
}
