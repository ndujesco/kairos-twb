/**
 * Initials on a quiet tone. People are circles; organisations (NGOs) are
 * squared off, the way X marks organisation accounts.
 */
const TONES = ["emerald", "sky", "rose", "amber", "violet", "slate"];

export function initials(name: string) {
  const seg =
    typeof Intl !== "undefined" && "Segmenter" in Intl
      ? new Intl.Segmenter("en", { granularity: "grapheme" })
      : null;
  const first = (w: string) =>
    seg ? (seg.segment(w)[Symbol.iterator]().next().value?.segment ?? "") : w.charAt(0);
  const words = name.trim().split(/\s+/).filter(Boolean);
  const picked = words.length > 1 ? [words[0], words[words.length - 1]] : words.slice(0, 1);
  return picked.map(first).join("").toLocaleUpperCase("en-NG");
}

export default function Avatar({
  name = "",
  color,
  size = 10,
  square = false,
}: {
  name?: string;
  /** Kept for the stored avatarColor; mapped to a tone. */
  color: string;
  /** Legacy field from the data model; the interface no longer draws emoji. */
  emoji?: string;
  size?: number;
  square?: boolean;
}) {
  const tone = TONES.includes(color) ? color : "slate";
  const px = size * 4;
  return (
    <span
      className={`tone-${tone} inline-flex shrink-0 select-none items-center justify-center font-semibold`}
      style={{
        width: px,
        height: px,
        fontSize: Math.max(11, Math.round(px * 0.38)),
        borderRadius: square ? Math.round(px * 0.22) : 9999,
        letterSpacing: "0.01em",
      }}
      aria-hidden="true"
    >
      {initials(name) || "·"}
    </span>
  );
}
