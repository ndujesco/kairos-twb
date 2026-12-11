import { ImageResponse } from "next/og";
import { OG, loadOgFonts, ogFontConfig, ogMark, ogText } from "@/lib/og/fonts";
import { dbConnect } from "@/lib/db";
import { Cause, type IUser } from "@/lib/models";
import fs from "node:fs";
import path from "node:path";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Kairos cause";

export default async function OgImage(props: { params: Promise<{ slug: string }> }) {
  const fonts = await loadOgFonts();
  const { slug } = await props.params;
  await dbConnect();
  const cause = await Cause.findOne({ slug }).populate<{ organizer: IUser }>("organizer").lean();

  const naira = (n: number) => "\u20A6" + Math.round(n).toLocaleString("en-NG");

  /* The share card leads with the evidence rather than a decorative avatar.
     A real document photographs as a real document; a gradient and an emoji
     photograph as a template, which is the opposite of what this product is
     claiming about itself. */
  /* Only the cause that actually owns the document may show it. A medical
     appeal wearing a school-fees advice would be worse than no image at all. */
  const THUMBS: Record<string, string> = {
    "/demo/docs/unilag-fee-demand-notice.pdf": "advice-thumb.png",
    "/demo/docs/luth-surgical-estimate.pdf": "estimate-thumb.png",
  };
  let doc: string | null = null;
  const attached = cause?.evidence?.find((e) => e.url && THUMBS[e.url]);
  if (attached?.url) {
    try {
      const f = path.join(process.cwd(), "public/demo/docs", THUMBS[attached.url]);
      if (fs.existsSync(f)) doc = `data:image/png;base64,${fs.readFileSync(f).toString("base64")}`;
    } catch {
      /* fall through to the budget panel */
    }
  }
  const lines = (cause?.budget ?? []).slice(0, 3);
  const budget = cause?.budget ?? [];
  const paid = budget.reduce((s, b) => s + (b.spent ?? 0), 0);
  const held = cause?.escrowBalance ?? 0;
  const goal = Math.max(cause?.goal ?? 1, 1);
  const toGo = Math.max(0, goal - paid - held);
  const RULE = OG.line;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: OG.paper, fontFamily: "Elms Sans", color: OG.ink }}>
        {/* evidence: the document if there is one, otherwise the budget itself */}
        <div style={{ width: 470, height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: OG.wash, borderRight: `1px solid ${RULE}`, overflow: "hidden" }}>
          {doc ? (
            <img src={doc} width={400} height={350} style={{ objectFit: "cover", objectPosition: "top", border: `1px solid ${RULE}`, boxShadow: "0 18px 40px rgba(20,24,48,0.16)" }} />
          ) : (
            <div style={{ display: "flex", flexDirection: "column", width: 390, background: OG.paper, border: `1px solid ${RULE}`, boxShadow: "0 18px 40px rgba(20,24,48,0.12)" }}>
              <div style={{ display: "flex", padding: "18px 22px", borderBottom: `1px solid ${RULE}`, fontSize: 19, fontWeight: 600 }}>
                Where every naira goes
              </div>
              {lines.map((b, i) => (
                <div key={i} style={{ display: "flex", flexDirection: "column", gap: 4, padding: "14px 22px", borderBottom: `1px solid ${RULE}` }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
                    <span style={{ fontSize: 20, fontWeight: 600, maxWidth: 230 }}>{ogText(b.label)}</span>
                    <span style={{ fontSize: 20, fontWeight: 600 }}>{naira(b.amount)}</span>
                  </div>
                  <span style={{ fontSize: 16, color: OG.ink2 }}>Paid only to {ogText(b.vendor?.name ?? "")}</span>
                </div>
              ))}
              <div style={{ display: "flex", padding: "14px 22px", fontSize: 16, color: OG.ink2 }}>
                The organiser cannot withdraw it.
              </div>
            </div>
          )}
        </div>

        {/* the cause */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "46px 52px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {ogMark(34)}
            <span style={{ fontSize: 26, fontWeight: 600, letterSpacing: -0.5 }}>Kairos</span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ display: "flex", fontSize: cause && cause.title.length > 46 ? 46 : 54, lineHeight: 1.08, fontWeight: 600, letterSpacing: -1.4 }}>
              {ogText(cause?.title ?? "A cause on Kairos")}
            </div>
            <div style={{ display: "flex", fontSize: 22, color: OG.ink2 }}>
              {cause?.organizer?.name ? `Organised by ${ogText(cause.organizer.name)}` : "A cause on Kairos"}
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 12 }}>
              <span style={{ fontSize: 48, fontWeight: 600, letterSpacing: -1.5 }}>{naira(cause?.raised ?? 0)}</span>
              <span style={{ fontSize: 22, color: OG.ink2 }}>raised of {naira(cause?.goal ?? 0)}</span>
            </div>
            <div style={{ display: "flex", width: "100%", height: 12, gap: 3 }}>
              {paid > 0 && <div style={{ display: "flex", flexGrow: paid, background: OG.paid, borderRadius: 2 }} />}
              {held > 0 && <div style={{ display: "flex", flexGrow: held, background: OG.held, borderRadius: 2 }} />}
              {toGo > 0 && <div style={{ display: "flex", flexGrow: toGo, background: OG.line, borderRadius: 2 }} />}
            </div>
            <div style={{ display: "flex", gap: 26, fontSize: 19, color: OG.ink2 }}>
              <span style={{ display: "flex" }}>{naira(paid)} paid to providers</span>
              <span style={{ display: "flex" }}>{naira(held)} held in escrow</span>
            </div>
          </div>
        </div>
      </div>
    ),
    { ...size, fonts: ogFontConfig(fonts) }
  );
}
