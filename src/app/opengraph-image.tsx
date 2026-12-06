import { ImageResponse } from "next/og";

export const alt = "No Stress Entertainment — Live Nights. Zero Stress.";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "linear-gradient(135deg, #070a12 0%, #0b1630 58%, #135bec 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 72,
                height: 60,
                borderRadius: 14,
                background: "#135bec",
                color: "#ffffff",
                fontSize: 26,
                fontWeight: 800,
                letterSpacing: "0.04em",
              }}
            >
              NSE
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: 24, fontWeight: 800, color: "#ffffff" }}>
                No Stress Entertainment
              </span>
              <span style={{ fontSize: 15, color: "#9aa8c4", marginTop: 2 }}>
                LAGOS · BAYELSA
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              padding: "10px 20px",
              borderRadius: 999,
              background: "rgba(255,255,255,0.12)",
              border: "1px solid rgba(255,255,255,0.22)",
              fontSize: 16,
              fontWeight: 700,
              color: "#dce8ff",
            }}
          >
            Instant QR Passes
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", maxWidth: 880 }}>
          <div
            style={{
              fontSize: 74,
              fontWeight: 800,
              lineHeight: 1.04,
              letterSpacing: "-0.03em",
              color: "#ffffff",
            }}
          >
            Live Nights. Zero Stress.
          </div>
          <div
            style={{
              fontSize: 26,
              color: "#cdd8ec",
              marginTop: 22,
              lineHeight: 1.45,
            }}
          >
            Concerts, rooftop sessions, stand-up comedy, and VIP experiences — with instant scannable QR entry.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(255,255,255,0.16)",
            paddingTop: 24,
            fontSize: 18,
            color: "#b7d3ff",
            fontWeight: 600,
          }}
        >
          <span>Discover Events · Book Seamlessly · Express QR Gate</span>
          <span style={{ color: "#ffffff", fontWeight: 700 }}>nostress.ng</span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
