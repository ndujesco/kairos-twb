/**
 * Fonts for share images. Elms Sans is the app's own face and covers the naira
 * sign and Yoruba and Igbo diacritics, which satori's default font lacks.
 * Read from disk; `outputFileTracingIncludes` in next.config.ts ships the .ttf
 * files with the serverless bundle.
 */
import { readFile } from "fs/promises";
import path from "path";

type OgFonts = { regular: Buffer; semibold: Buffer };
let cache: OgFonts | null = null;

const FONT_DIR = path.join(process.cwd(), "src", "lib", "og");

export async function loadOgFonts() {
  if (cache) return cache;
  const [regular, semibold] = await Promise.all([
    readFile(path.join(FONT_DIR, "ElmsSans-Regular.ttf")),
    readFile(path.join(FONT_DIR, "ElmsSans-SemiBold.ttf")),
  ]);
  cache = { regular, semibold };
  return cache;
}

export function ogFontConfig(fonts: OgFonts) {
  return [
    { name: "Elms Sans", data: fonts.regular, weight: 400 as const, style: "normal" as const },
    { name: "Elms Sans", data: fonts.semibold, weight: 600 as const, style: "normal" as const },
  ];
}

/** The light palette from globals.css, for images that cannot read CSS. */
export const OG = {
  paper: "#ffffff",
  wash: "#f3f4f8",
  ink: "#141830",
  ink2: "#474d6b",
  muted: "#676d8c",
  line: "#e2e4ed",
  indigo: "#2a3b8f",
  held: "#b97509",
  heldInk: "#8a5503",
  paid: "#0b7a50",
  paidInk: "#08643f",
};

/** The hourglass, same paths as KairosMark: held sand above, paid sand below. */
export function ogMark(size: number) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size}>
      <path d="M8.6 6.2h6.8L12 9.6z" fill={OG.held} />
      <path d="M8.3 19.8v-2.7L12 13.6l3.7 3.5v2.7z" fill={OG.paid} />
      <path fill={OG.ink} d="M6 2v6l4 4-4 4v6h12v-6l-4-4 4-4V2H6zm10 14.5V20H8v-3.5l4-4 4 4zM8 7.5V4h8v3.5l-4 4-4-4z" />
    </svg>
  );
}

/**
 * Satori does not position combining marks, so a tone mark with no precomposed
 * form (the grave on "ọ̀" in Adébáyọ̀) would print beside its letter. Compose
 * what Unicode can, then drop the marks that are left, for share images only.
 */
export function ogText(s: string) {
  return s.normalize("NFC").replace(/[̀-ͯ]/g, "");
}
