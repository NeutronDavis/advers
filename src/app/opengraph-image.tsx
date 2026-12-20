import { ImageResponse } from "next/og";

export const alt = "Advers, Nigeria's multi-channel advertising platform";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "80px",
          background: "#17243a",
          color: "#ffffff",
        }}
      >
        <div style={{ fontSize: 96, fontWeight: 800, color: "#f26a3d" }}>Advers</div>
        <div style={{ fontSize: 52, fontWeight: 700, marginTop: 24, lineHeight: 1.15 }}>
          Put your brand on every screen in Nigeria
        </div>
        <div style={{ fontSize: 30, marginTop: 32, color: "#c9d2e0" }}>
          Billboards · Radio · TV · Press · Podcasts · Creators
        </div>
      </div>
    ),
    size
  );
}
