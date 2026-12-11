"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import NavIcon from "./NavIcon";
import Avatar from "./Avatar";
import VerifiedBadge from "./VerifiedBadge";
import BudgetStrip, { providerList } from "./BudgetStrip";
import DonateModal from "./DonateModal";
import { timeAgo } from "@/lib/format";
import type { CauseCardData } from "./types";

export default function CauseCard({ cause }: { cause: CauseCardData }) {
  const router = useRouter();
  const [donating, setDonating] = useState(false);
  const [vouched, setVouched] = useState(cause.vouchedByMe);
  const [vouchCount, setVouchCount] = useState(cause.vouchCount);
  const [copied, setCopied] = useState(false);

  async function toggleVouch() {
    setVouched(!vouched);
    setVouchCount((c) => c + (vouched ? -1 : 1));
    await fetch(`/api/causes/${cause.id}/vouch`, { method: "POST" });
    router.refresh();
  }

  async function share() {
    const url = `${window.location.origin}/cause/${cause.slug}`;
    await navigator.clipboard.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  const remaining = Math.max(0, cause.goal - cause.raised);
  const fullyFunded = remaining <= 0 || cause.status === "completed";
  const providers = providerList(cause.budget);
  const org = cause.organizer;

  return (
    <article className="border-b border-line px-4 pb-3 pt-4">
      <div className="flex gap-3">
        <Link href={`/profile/${org.handle}`} className="shrink-0" aria-label={org.name}>
          <Avatar name={org.name} color={org.avatarColor} square={org.ngo} />
        </Link>

        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-x-1.5 text-[14.5px] leading-5">
            <Link href={`/profile/${org.handle}`} className="truncate font-semibold hover:underline">
              {org.name}
            </Link>
            {org.verified && <VerifiedBadge />}
            {org.ngo && (
              <span className="rounded-[4px] border border-line-strong px-1 text-[11.5px] font-medium leading-4 text-ink-2">
                NGO
              </span>
            )}
            <span className="truncate text-muted">@{org.handle}</span>
            <span className="shrink-0 text-muted">
              <time dateTime={cause.createdAt}>{timeAgo(cause.createdAt)}</time>
            </span>
          </div>

          <Link href={`/cause/${cause.slug}`} className="group mt-1 block">
            <h2 className="text-title font-semibold tracking-[-0.01em] group-hover:underline group-hover:decoration-line-strong group-hover:underline-offset-4">
              {cause.title}
            </h2>
            <p className="voice mt-1 line-clamp-3 text-[15px] text-ink-2">{cause.summary}</p>
          </Link>

          <div className="mt-3.5">
            <BudgetStrip
              goal={cause.goal}
              raised={cause.raised}
              escrow={cause.escrow}
              budget={cause.budget}
            />
            {providers && (
              <p className="mt-2 text-meta text-muted">
                Paid only to <span className="text-ink-2">{providers}</span>
              </p>
            )}
          </div>

          <div className="mt-2 flex items-center justify-between">
            <div className="-ml-2 flex items-center text-muted">
              <Link
                href={`/cause/${cause.slug}#comments`}
                className="flex items-center gap-1.5 rounded-full px-2 py-1.5 text-[13px] transition-colors hover:bg-indigo-wash hover:text-indigo"
                aria-label="Comments"
              >
                <NavIcon name="Comment" className="h-[18px] w-[18px]" />
              </Link>
              <button
                onClick={toggleVouch}
                aria-pressed={vouched}
                className={`flex items-center gap-1.5 rounded-full px-2 py-1.5 text-[13px] transition-colors hover:bg-indigo-wash hover:text-indigo ${vouched ? "text-indigo" : ""}`}
                title={vouched ? "You vouch for this cause" : "Vouch: say you know this need is real"}
              >
                <NavIcon name="Vouch" active={vouched} className="h-[18px] w-[18px]" />
                <span className="figures">{vouchCount}</span>
                <span className="sr-only">{vouchCount === 1 ? "vouch" : "vouches"}</span>
              </button>
              <button
                onClick={share}
                className="flex items-center gap-1.5 rounded-full px-2 py-1.5 text-[13px] transition-colors hover:bg-indigo-wash hover:text-indigo"
                title="Copy the link. Anyone can give without an account."
              >
                <NavIcon name="Share" className="h-[18px] w-[18px]" />
                <span className={copied ? "text-ink" : "sr-only"}>{copied ? "Link copied" : "Share"}</span>
              </button>
              <span className="figures ml-1 text-[13px]">
                {cause.donorCount} {cause.donorCount === 1 ? "giver" : "givers"}
              </span>
            </div>

            {fullyFunded ? (
              <span className="flex items-center gap-1 text-[13.5px] font-medium text-paid-ink">
                <NavIcon name="Check" className="h-4 w-4" />
                {cause.status === "completed" ? "Completed" : "Fully funded"}
              </span>
            ) : cause.isMine ? (
              <Link href="/wallet" className="text-[13.5px] font-medium text-indigo hover:underline">
                Your cause
              </Link>
            ) : (
              <button
                onClick={() => setDonating(true)}
                className="rounded-full bg-indigo px-5 py-1.5 text-[14px] font-semibold text-on-indigo transition-colors hover:bg-indigo-hover"
              >
                Give
              </button>
            )}
          </div>
        </div>
      </div>

      {donating && (
        <DonateModal
          causeId={cause.id}
          causeTitle={cause.title}
          remaining={remaining}
          upkeepTaken={cause.upkeepTaken ?? 0}
          onClose={() => setDonating(false)}
        />
      )}
    </article>
  );
}
