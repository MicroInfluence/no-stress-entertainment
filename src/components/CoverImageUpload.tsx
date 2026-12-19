"use client";

import React, { useRef, useState } from "react";

interface CoverImageUploadProps {
  value: string;
  onChange: (url: string) => void;
  required?: boolean;
  label?: string;
  folder?: "posters" | "merch";
  helperText?: string;
  buttonLabel?: string;
}

async function compressImageIfNeeded(file: File): Promise<File> {
  if (file.size <= 750 * 1024 || typeof window === "undefined") {
    return file;
  }

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDim = 1400;
      let width = img.naturalWidth || img.width;
      let height = img.naturalHeight || img.height;

      if (width > maxDim || height > maxDim) {
        const scale = maxDim / Math.max(width, height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(file);
            return;
          }
          const outName = file.name.replace(/\.[^.]+$/, "") + ".jpg";
          resolve(new File([blob], outName, { type: "image/jpeg" }));
        },
        "image/jpeg",
        0.84
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

export function CoverImageUpload({
  value,
  onChange,
  required = false,
  label = "Event Cover Photo / Flyer",
  folder = "posters",
  helperText = "Portrait 4:5 flyers and landscape posters both display uncropped.",
  buttonLabel,
}: CoverImageUploadProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;

    setUploading(true);
    setError("");

    try {
      const prepared = await compressImageIfNeeded(rawFile);
      const formData = new FormData();
      formData.append("file", prepared);
      formData.append("folder", folder);

      const res = await fetch("/api/media/upload", {
        method: "POST",
        body: formData,
      });
      const out = await res.json();
      if (!res.ok) {
        setError(out.error || "Could not upload cover photo.");
        return;
      }
      onChange(String(out.url));
    } catch {
      setError("Network error uploading cover photo.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="form-group">
      <label className="form-label">{label}</label>
      <div
        style={{
          border: "1px dashed var(--nse-border-light)",
          borderRadius: 14,
          padding: 16,
          background: "var(--nse-alabaster)",
          display: "flex",
          flexDirection: "column",
          gap: 12,
        }}
      >
        {value ? (
          <div
            style={{
              position: "relative",
              height: 220,
              borderRadius: 12,
              overflow: "hidden",
              background: "#070a12",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <img
              src={value}
              alt="Event cover preview"
              style={{
                width: "100%",
                height: "100%",
                objectFit: "contain",
                display: "block",
              }}
            />
          </div>
        ) : (
          <div
            style={{
              padding: "24px 16px",
              textAlign: "center",
              fontSize: 13,
              color: "var(--nse-slate)",
            }}
          >
            Upload your event flyer or cover photo (JPG, PNG, or WebP).
          </div>
        )}

        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            onChange={handleFileSelect}
            style={{ display: "none" }}
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="btn btn-primary btn-sm"
          >
            {uploading
              ? "Uploading Photo..."
              : value
              ? buttonLabel
                ? `Replace ${buttonLabel}`
                : "Replace Cover Photo"
              : buttonLabel || "Upload Cover Photo"}
          </button>
          {value && (
            <button
              type="button"
              onClick={() => onChange("")}
              className="btn btn-outline btn-sm"
            >
              Remove
            </button>
          )}
          <span style={{ fontSize: 12, color: "var(--nse-slate-light)" }}>
            {helperText}
          </span>
        </div>

        {required && !value && (
          <input
            type="text"
            required
            value={value}
            onChange={() => {}}
            aria-hidden="true"
            tabIndex={-1}
            style={{ position: "absolute", opacity: 0, pointerEvents: "none", height: 0, width: 0 }}
          />
        )}

        {error && (
          <div style={{ fontSize: 12, color: "var(--nse-danger)", fontWeight: 600 }}>
            {error}
          </div>
        )}
      </div>
    </div>
  );
}
