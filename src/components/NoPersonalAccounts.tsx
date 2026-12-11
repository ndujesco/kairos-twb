import NavIcon from "./NavIcon";

/**
 * The one warning givers must see before they send money. Fraud on giving
 * platforms usually happens off them: "send it straight to my account".
 * Kairos never needs that, so the interface says so where money is sent.
 */
const DETAIL = {
  cause:
    "Give only with the button on this page. Kairos holds every gift in escrow and pays the providers in the budget directly.",
  transfer:
    "Pay only into the escrow account above. Kairos will never ask you to transfer to an organiser, a provider or anyone else.",
};

export default function NoPersonalAccounts({
  where,
  className = "",
}: {
  where: keyof typeof DETAIL;
  className?: string;
}) {
  return (
    <aside
      aria-label="Safety note"
      className={`grid grid-cols-[20px_1fr] gap-x-2.5 rounded-[10px] border border-line-strong px-3.5 py-3 ${className}`}
    >
      <NavIcon name="Shield" className="mt-px h-5 w-5 text-ink" />
      <p className="text-[14px] leading-relaxed text-ink-2">
        <strong className="font-semibold text-ink">Do not send money to a personal account.</strong>{" "}
        {DETAIL[where]}
      </p>
    </aside>
  );
}
