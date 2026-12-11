"use client";

import { useState } from "react";
import Link from "next/link";
import DonateModal from "@/components/DonateModal";

export default function CauseActions({
  causeId,
  causeTitle,
  slug,
  completed,
  remaining,
  upkeepTaken,
  isOwner = false,
  guest = false,
}: {
  causeId: string;
  causeTitle: string;
  slug: string;
  completed: boolean;
  remaining: number;
  upkeepTaken: number;
  isOwner?: boolean;
  guest?: boolean;
}) {
  const [donating, setDonating] = useState(false);
  const [copied, setCopied] = useState(false);

  const fullyFunded = completed || remaining <= 0;

  async function share() {
    const url = `${window.location.origin}/cause/${slug}`;
    await navigator.clipboard.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="mt-5 flex gap-2.5">
      {isOwner ? (
        /* You cannot give to your own cause. The organiser's real action is
           paying a provider, which lives in the wallet. */
        <Link
          href="/wallet"
          className="flex flex-1 items-center justify-center rounded-full bg-indigo py-3 text-center text-[16px] font-semibold text-on-indigo transition-colors hover:bg-indigo-hover"
        >
          {fullyFunded ? "Pay a provider" : "Manage in your wallet"}
        </Link>
      ) : fullyFunded ? (
        <div className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-paid-wash py-3 text-center text-[16px] font-semibold text-paid-ink">
          Fully funded
        </div>
      ) : (
        <button
          onClick={() => setDonating(true)}
          className="flex-1 rounded-full bg-indigo py-3 text-[16px] font-semibold text-on-indigo transition-colors hover:bg-indigo-hover"
        >
          {guest ? "Give anonymously" : "Give to this cause"}
        </button>
      )}
      <button
        onClick={share}
        className="rounded-full border border-line-strong px-5 py-3 text-[15px] font-medium transition-colors hover:bg-wash"
        title="Anyone with this link can give, no account needed"
      >
        {copied ? "Link copied" : "Copy link"}
      </button>
      {donating && !isOwner && (
        <DonateModal
          causeId={causeId}
          causeTitle={causeTitle}
          remaining={remaining}
          upkeepTaken={upkeepTaken}
          guest={guest}
          onClose={() => setDonating(false)}
        />
      )}
    </div>
  );
}
