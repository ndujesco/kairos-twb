import { ImageResponse } from "next/og";
import { OG, loadOgFonts, ogFontConfig, ogMark, ogText } from "@/lib/og/fonts";
import { dbConnect } from "@/lib/db";
import { Cause, Donation, User } from "@/lib/models";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Kairos profile";

/* the light avatar tones from globals.css: [background, ink] */
const TONES: Record<string, [string, string]> = {
  emerald: ["#dcefe5", "#0b5e3e"],
  sky: ["#e0e7f6", "#26407a"],
  rose: ["#f6e2e0", "#8a2f2b"],
  amber: ["#f6ead3", "#7a4e06"],
  violet: ["#e8e4f3", "#4a3a7a"],
  slate: ["#e5e7ee", "#3b4158"],
};

export default async function OgImage(props: { params: Promise<{ handle: string }> }) {
  const fonts = await loadOgFonts();
  const { handle } = await props.params;
  await dbConnect();
  const user = await User.findOne({ handle }).lean();

  const [causes, donations] = user
    ? await Promise.all([
        Cause.find({ organizer: user._id }).lean(),
        Donation.find({ donor: user._id }).lean(),
      ])
    : [[], []];

  const totalRaised = causes.reduce((s, c) => s + c.raised, 0);
  const totalGiven = donations.reduce((s, d) => s + d.amount, 0);
  const [toneBg, toneInk] = TONES[user?.avatarColor ?? "slate"] ?? TONES.slate;
  const naira = (n: number) => "\u20A6" + Math.round(n).toLocaleString("en-NG");
  const initials = (user?.name ?? "Kairos")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => Array.from(w)[0])
    .join("")
    .toUpperCase();
  const stats: [string, string][] = [
    [naira(totalRaised), "raised for causes"],
    [naira(totalGiven), "given"],
    [String(causes.length), causes.length === 1 ? "cause organised" : "causes organised"],
  ];

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "60px 72px", background: OG.paper, fontFamily: "Elms Sans", color: OG.ink }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {ogMark(34)}
          <span style={{ fontSize: 26, fontWeight: 600, letterSpacing: -0.5 }}>Kairos</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 36 }}>
          <div style={{ width: 168, height: 168, borderRadius: user?.role === "ngo" ? 36 : 999, display: "flex", alignItems: "center", justifyContent: "center", background: toneBg, color: toneInk, fontSize: 64, fontWeight: 600 }}>
            {initials}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span style={{ fontSize: 60, fontWeight: 600, letterSpacing: -1.6 }}>{ogText(user?.name ?? "Kairos")}</span>
            <span style={{ fontSize: 28, color: OG.ink2 }}>
              @{user?.handle ?? "kairos"}
              {user?.verified?.identity ? ", identity verified" : ""}
            </span>
          </div>
        </div>
        <div style={{ display: "flex", gap: 64, borderTop: `2px solid ${OG.ink}`, paddingTop: 22 }}>
          {stats.map(([v, k]) => (
            <div key={k} style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <span style={{ fontSize: 40, fontWeight: 600, letterSpacing: -1 }}>{v}</span>
              <span style={{ fontSize: 22, color: OG.ink2 }}>{k}</span>
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size, fonts: ogFontConfig(fonts) }
  );
}
