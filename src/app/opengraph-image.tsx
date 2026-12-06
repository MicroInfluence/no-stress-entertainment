import fs from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";

export const alt = "NSE — No Stress Entertainment Ltd";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

function loadLogoDataUri(): string | null {
  try {
    const logoPath = path.join(process.cwd(), "public", "images", "nse-logo.png");
    const buf = fs.readFileSync(logoPath);
    return `data:image/png;base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

export default function OpenGraphImage() {
  const logoSrc = loadLogoDataUri();

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          position: "relative",
          background:
            "radial-gradient(circle at 50% 40%, #163b8c 0%, #0a1428 48%, #070a12 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
          padding: "56px",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            width: "100%",
            height: "100%",
            borderRadius: 28,
            border: "1px solid rgba(255,255,255,0.14)",
            background: "rgba(7, 10, 18, 0.36)",
            padding: "48px 64px",
          }}
        >
          {logoSrc ? (
            <img
              src={logoSrc}
              alt="No Stress Entertainment Ltd"
              width={760}
              height={246}
              style={{
                objectFit: "contain",
              }}
            />
          ) : (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
              }}
            >
              <div
                style={{
                  fontSize: 210,
                  fontWeight: 900,
                  lineHeight: 0.92,
                  letterSpacing: "0.08em",
                  color: "#ffffff",
                }}
              >
                NSE
              </div>
              <div
                style={{
                  fontSize: 34,
                  fontWeight: 700,
                  letterSpacing: "0.28em",
                  color: "#dce8ff",
                  marginTop: 18,
                }}
              >
                NO STRESS ENTERTAINMENT
              </div>
            </div>
          )}

          <div
            style={{
              display: "flex",
              width: 112,
              height: 5,
              borderRadius: 999,
              background: "#135bec",
              marginTop: 34,
              marginBottom: 24,
            }}
          />

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 20,
              fontWeight: 600,
              letterSpacing: "0.22em",
              color: "#a8c0e4",
              textTransform: "uppercase",
            }}
          >
            NIGERIA · LIVE NIGHTS. ZERO STRESS.
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
