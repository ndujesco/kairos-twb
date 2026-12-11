/** Identity on file. Indigo, because it is a fact about a person, not about money. */
export default function VerifiedBadge({ label = "Identity verified" }: { label?: string }) {
  return (
    <span title={label} className="inline-flex items-center text-indigo">
      <svg viewBox="0 0 20 20" className="h-[15px] w-[15px]" role="img" aria-label={label}>
        <path
          fill="currentColor"
          d="M10 1.5l1.9 1.4 2.3-.3.9 2.2 2.2.9-.3 2.3 1.4 1.9-1.4 1.9.3 2.3-2.2.9-.9 2.2-2.3-.3L10 18.5l-1.9-1.4-2.3.3-.9-2.2-2.2-.9.3-2.3L1.5 10l1.4-1.9-.3-2.3 2.2-.9.9-2.2 2.3.3z"
        />
        <path
          d="M6.6 10.2l2.3 2.3 4.5-4.8"
          fill="none"
          stroke="var(--paper)"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
