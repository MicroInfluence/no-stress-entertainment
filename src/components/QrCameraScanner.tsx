"use client";

import React, { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";

interface QrCameraScannerProps {
  onDetected: (decodedValue: string) => void;
}

export function QrCameraScanner({ onDetected }: QrCameraScannerProps) {
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastScanRef = useRef<{ value: string; at: number }>({ value: "", at: 0 });
  const onDetectedRef = useRef(onDetected);

  useEffect(() => {
    onDetectedRef.current = onDetected;
  }, [onDetected]);

  function stopCamera() {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  }

  useEffect(() => {
    if (!cameraOpen) return;
    let cancelled = false;

    async function start() {
      setCameraError("");
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(
          "Live camera requires HTTPS or localhost. Use 'Scan QR from Image' or paste code below."
        );
        setCameraOpen(false);
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;

        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        video.setAttribute("playsinline", "true");
        await video.play();

        const tick = () => {
          if (cancelled) return;
          const v = videoRef.current;
          const c = canvasRef.current;
          if (v && c && v.readyState === v.HAVE_ENOUGH_DATA && v.videoWidth > 0) {
            c.width = v.videoWidth;
            c.height = v.videoHeight;
            const ctx = c.getContext("2d", { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(v, 0, 0, c.width, c.height);
              const imgData = ctx.getImageData(0, 0, c.width, c.height);
              const code = jsQR(imgData.data, imgData.width, imgData.height, {
                inversionAttempts: "dontInvert",
              });
              if (code?.data) {
                const now = Date.now();
                if (
                  code.data !== lastScanRef.current.value ||
                  now - lastScanRef.current.at > 2500
                ) {
                  lastScanRef.current = { value: code.data, at: now };
                  onDetectedRef.current(code.data);
                }
              }
            }
          }
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      } catch {
        if (!cancelled) {
          setCameraError(
            "Camera access blocked or unavailable. Allow camera permission or use 'Scan QR from Image'."
          );
          setCameraOpen(false);
        }
      }
    }

    start();
    return () => {
      cancelled = true;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [cameraOpen]);

  function handleImageScan(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError("");

    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        setCameraError("Could not read image.");
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(imgData.data, imgData.width, imgData.height);
      if (code?.data) {
        onDetectedRef.current(code.data);
      } else {
        setCameraError("No readable QR code found in that image.");
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setCameraError("Could not open image file.");
    };
    img.src = objectUrl;
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
        <button
          type="button"
          className={`btn btn-sm ${cameraOpen ? "btn-outline" : "btn-black"}`}
          onClick={() => (cameraOpen ? stopCamera() : setCameraOpen(true))}
        >
          {cameraOpen ? "Close Camera Scanner" : "Open Live Camera Scanner"}
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleImageScan}
          style={{ display: "none" }}
        />
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={() => fileInputRef.current?.click()}
        >
          Scan QR from Image
        </button>
      </div>

      {cameraError && (
        <div
          style={{
            marginBottom: 10,
            padding: "10px 12px",
            borderRadius: 10,
            background: "var(--nse-danger-bg)",
            color: "var(--nse-danger)",
            fontSize: 12,
            fontWeight: 600,
          }}
        >
          {cameraError}
        </div>
      )}

      {cameraOpen && (
        <div
          style={{
            position: "relative",
            borderRadius: 14,
            overflow: "hidden",
            background: "#070a12",
            border: "2px solid var(--nse-blue)",
            marginBottom: 12,
          }}
        >
          <video
            ref={videoRef}
            muted
            playsInline
            style={{ width: "100%", maxHeight: 300, objectFit: "cover", display: "block" }}
          />
          <canvas ref={canvasRef} style={{ display: "none" }} />
          <div
            style={{
              position: "absolute",
              bottom: 10,
              left: 10,
              right: 10,
              textAlign: "center",
              fontSize: 12,
              fontWeight: 700,
              color: "#fff",
              background: "rgba(7, 10, 18, 0.72)",
              padding: "6px 10px",
              borderRadius: 8,
            }}
          >
            Point camera at guest&apos;s No Stress QR ticket pass
          </div>
        </div>
      )}
    </div>
  );
}
