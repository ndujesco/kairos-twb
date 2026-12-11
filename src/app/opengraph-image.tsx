import { ImageResponse } from "next/og";
import { OG, loadOgFonts, ogFontConfig, ogMark } from "@/lib/og/fonts";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Kairos: giving you can trace";

/* The share card shows the product's one idea: a budget, part paid, part held. */
export default async function OgImage() {
  const fonts = await loadOgFonts();
  const lines = [
    { label: "Rent arrears", vendor: "Bayo & Co Estate Agents", w: 6, paid: 1, held: 0 },
    { label: "Foodstuff", vendor: "Iya Kemi Provisions", w: 1, paid: 0, held: 1 },
  ];
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px 72px", background: OG.paper, fontFamily: "Elms Sans", color: OG.ink }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          {ogMark(52)}
          <span style={{ fontSize: 40, fontWeight: 600, letterSpacing: -1 }}>Kairos</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ display: "flex", fontSize: 76, fontWeight: 600, lineHeight: 1.04, letterSpacing: -2.4, maxWidth: 980 }}>
            Know where every naira you give goes.
          </div>
          <div style={{ display: "flex", fontSize: 30, color: OG.ink2, maxWidth: 940, lineHeight: 1.35 }}>
            Gifts wait in escrow and are paid only to the providers in a published budget. Every giver gets a receipt for their share.
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", gap: 6, height: 18 }}>
            {lines.map((l) => (
              <div key={l.label} style={{ display: "flex", flexGrow: l.w, background: l.paid ? OG.paid : l.held ? OG.held : OG.line, borderRadius: 3 }} />
            ))}
          </div>
          <div style={{ display: "flex", gap: 36, fontSize: 24, color: OG.ink2 }}>
            <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ width: 16, height: 16, background: OG.paid, borderRadius: 3 }} /> paid to providers
            </span>
            <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ width: 16, height: 16, background: OG.held, borderRadius: 3 }} /> held in escrow
            </span>
          </div>
        </div>
      </div>
    ),
    { ...size, fonts: ogFontConfig(fonts) }
  );
}
