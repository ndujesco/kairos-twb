/**
 * The Kairos hourglass. The mono path matches the favicon and share images.
 * The "sand" variant fills the two chambers with the product's two money
 * colours: held above, paid below.
 */
export default function KairosMark({
  size = 24,
  className = "",
  sand = false,
}: {
  size?: number;
  className?: string;
  sand?: boolean;
}) {
  if (!sand) {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true" className={className}>
        <path d="M6 2v6l4 4-4 4v6h12v-6l-4-4 4-4V2H6zm10 14.5V20H8v-3.5l4-4 4 4zM8 7.5V4h8v3.5l-4 4-4-4z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className={className}>
      <path d="M8.6 6.2h6.8L12 9.6z" fill="var(--held)" />
      <path d="M8.3 19.8v-2.7L12 13.6l3.7 3.5v2.7z" fill="var(--paid)" />
      <path fill="currentColor" d="M6 2v6l4 4-4 4v6h12v-6l-4-4 4-4V2H6zm10 14.5V20H8v-3.5l4-4 4 4zM8 7.5V4h8v3.5l-4 4-4-4z" />
    </svg>
  );
}
