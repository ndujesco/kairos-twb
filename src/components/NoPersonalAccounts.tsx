/**
 * The warning every giver must see before sending money. Fraud on giving
 * platforms usually happens off them ("send it straight to my account"), and
 * Kairos never needs that, so the interface says so where money is sent.
 */
const DETAIL = {
  cause:
    "Give only with the Donate button on this page. Kairos holds every gift in escrow and pays the vendors in the budget directly.",
  transfer:
    "Pay only into the escrow account above. Kairos will never ask you to transfer to an organizer, a vendor or anyone else.",
};

export default function NoPersonalAccounts({
  where,
  className = "",
}: {
  where: keyof typeof DETAIL;
  className?: string;
}) {
  return (
    <div
      role="note"
      className={`flex gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/[0.07] p-3 text-[13px] leading-snug ${className}`}
    >
      <svg viewBox="0 0 24 24" className="mt-px h-[18px] w-[18px] shrink-0 text-amber-500" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3.5 19 6v5.5c0 4.3-2.9 7.9-7 9-4.1-1.1-7-4.7-7-9V6zM12 8.5v4M12 15.5h.01" />
      </svg>
      <p className="text-muted">
        <b className="text-foreground">Do not send money to a personal account.</b>{" "}
        {DETAIL[where]}
      </p>
    </div>
  );
}
