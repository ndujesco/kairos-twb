"use client";

import { useState, type ReactNode } from "react";

/**
 * The two halves of a wallet: what you are holding for other people, and what
 * you have given. They are different jobs, so they get a tab each rather than
 * one long scroll, in the same segmented style as the feed.
 */
export default function WalletTabs({
  manageLabel,
  giveLabel,
  manage,
  give,
}: {
  manageLabel: string;
  giveLabel: string;
  manage: ReactNode;
  give: ReactNode;
}) {
  const [tab, setTab] = useState<"manage" | "give">("manage");

  return (
    <>
      <div role="tablist" className="sticky top-[57px] z-10 flex border-b border-line bg-paper/90 backdrop-blur-md">
        {(
          [
            ["manage", manageLabel],
            ["give", giveLabel],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            aria-selected={tab === id}
            role="tab"
            className={`relative flex-1 px-4 py-3 text-[15px] transition-colors hover:bg-wash ${
              tab === id ? "font-semibold text-ink" : "text-muted"
            }`}
          >
            {label}
            {tab === id && <span className="absolute inset-x-0 bottom-0 mx-auto h-[3px] w-14 rounded-full bg-indigo" />}
          </button>
        ))}
      </div>
      <div>{tab === "manage" ? manage : give}</div>
    </>
  );
}
