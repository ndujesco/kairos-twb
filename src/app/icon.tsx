import { ImageResponse } from "next/og";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#141830",
          borderRadius: 7,
        }}
      >
        {/* same paths as KairosMark: held sand above, paid sand below */}
        <svg viewBox="0 0 24 24" width={24} height={24}>
          <path d="M8.6 6.2h6.8L12 9.6z" fill="#e6a23c" />
          <path d="M8.3 19.8v-2.7L12 13.6l3.7 3.5v2.7z" fill="#3fbf8a" />
          <path fill="#ffffff" d="M6 2v6l4 4-4 4v6h12v-6l-4-4 4-4V2H6zm10 14.5V20H8v-3.5l4-4 4 4zM8 7.5V4h8v3.5l-4 4-4-4z" />
        </svg>
      </div>
    ),
    { ...size }
  );
}
