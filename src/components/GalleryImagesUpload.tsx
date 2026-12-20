"use client";

import React, { useRef, useState } from "react";

interface GalleryImagesUploadProps {
  value: string[];
  onChange: (urls: string[]) => void;
  maxImages?: number;
  label?: string;
}

async function compressGalleryImageIfNeeded(file: File): Promise<File> {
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

export function GalleryImagesUpload({
  value,
  onChange,
  maxImages = 8,
  label = "Additional Event Photos / Gallery (Optional)",
}: GalleryImagesUploadProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [progressText, setProgressText] = useState("");
  const [error, setError] = useState("");

  const uploading = Boolean(progressText);
  const remainingSlots = Math.max(0, maxImages - value.length);

  async function handleFilesSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const rawFiles = Array.from(e.target.files || []);
    if (rawFiles.length === 0) return;

    const toUpload = rawFiles.slice(0, remainingSlots);
    if (toUpload.length === 0) {
      setError(`Maximum of ${maxImages} gallery photos reached.`);
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    setError("");
    const nextUrls = [...value];

    try {
      for (let i = 0; i < toUpload.length; i++) {
        setProgressText(`Uploading ${i + 1} of ${toUpload.length}...`);
        const prepared = await compressGalleryImageIfNeeded(toUpload[i]);
        const formData = new FormData();
        formData.append("file", prepared);
        formData.append("folder", "posters");

        const res = await fetch("/api/media/upload", {
          method: "POST",
          body: formData,
        });
        const out = await res.json();
        if (!res.ok) {
          setError(out.error || `Failed to upload image ${i + 1}.`);
          break;
        }
        const uploadedUrl = String(out.url || "").trim();
        if (uploadedUrl && !nextUrls.includes(uploadedUrl)) {
          nextUrls.push(uploadedUrl);
        }
      }
      onChange(nextUrls);
    } catch {
      setError("Network error while uploading gallery photos.");
    } finally {
      setProgressText("");
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function moveLeft(idx: number) {
    if (idx <= 0) return;
    const next = [...value];
    const tmp = next[idx - 1];
    next[idx - 1] = next[idx];
    next[idx] = tmp;
    onChange(next);
  }

  function removeAt(idx: number) {
    onChange(value.filter((_, i) => i !== idx));
  }

  return (
    <div className="form-group">
      <label className="form-label">
        {label} ({value.length} / {maxImages})
      </label>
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
        {value.length > 0 ? (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(112px, 1fr))",
              gap: 10,
            }}
          >
            {value.map((url, idx) => (
              <div
                key={url}
                style={{
                  borderRadius: 10,
                  overflow: "hidden",
                  background: "#fff",
                  border: "1px solid var(--nse-border-light)",
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                <div style={{ aspectRatio: "1 / 1", background: "#070a12", overflow: "hidden" }}>
                  <img
                    src={url}
                    alt={`Event gallery photo ${idx + 1}`}
                    style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                  />
                </div>
                <div
                  style={{
                    display: "flex",
                    gap: 4,
                    padding: 6,
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  {idx > 0 ? (
                    <button
                      type="button"
                      onClick={() => moveLeft(idx)}
                      className="btn btn-outline btn-sm"
                      style={{ padding: "4px 6px", fontSize: 11 }}
                      title="Move photo left"
                    >
                      Left
                    </button>
                  ) : (
                    <span style={{ fontSize: 10, color: "var(--nse-slate-light)", fontWeight: 700 }}>
                      #{idx + 1}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => removeAt(idx)}
                    className="btn btn-outline btn-sm"
                    style={{ padding: "4px 6px", fontSize: 11, color: "var(--nse-danger)" }}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ fontSize: 13, color: "var(--nse-slate)", textAlign: "center", padding: "10px 8px" }}>
            Select one or more photos (artist portraits, past crowd shots, venue visuals) to show an image gallery on the event page.
          </div>
        )}

        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,image/avif"
            onChange={handleFilesSelect}
            style={{ display: "none" }}
          />
          <button
            type="button"
            disabled={uploading || remainingSlots === 0}
            onClick={() => inputRef.current?.click()}
            className="btn btn-black btn-sm"
          >
            {uploading
              ? progressText
              : remainingSlots === 0
              ? `Max ${maxImages} Photos Reached`
              : "Add Gallery Photos"}
          </button>
          <span style={{ fontSize: 12, color: "var(--nse-slate-light)" }}>
            Select multiple JPG, PNG, WebP, or AVIF images at once (up to {maxImages}).
          </span>
        </div>

        {error && (
          <div style={{ fontSize: 12, color: "var(--nse-danger)", fontWeight: 600 }}>
            {error}
          </div>
        )}
      </div>
    </div>
  );
}
