import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 38,
          background: "linear-gradient(135deg, #070a12 0%, #135bec 100%)",
          color: "#ffffff",
          fontSize: 64,
          fontWeight: 800,
          fontFamily: "sans-serif",
          letterSpacing: "0.03em",
        }}
      >
        NSE
      </div>
    ),
    { ...size }
  );
}
