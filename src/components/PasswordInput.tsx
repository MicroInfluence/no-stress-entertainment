"use client";

import React, { useState } from "react";

interface PasswordInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  className?: string;
}

export function PasswordInput({
  className = "input",
  style,
  ...rest
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
      <input
        {...rest}
        type={visible ? "text" : "password"}
        className={className}
        style={{ paddingRight: 64, width: "100%", ...style }}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        style={{
          position: "absolute",
          right: 8,
          background: "transparent",
          border: "none",
          color: "var(--nse-blue)",
          fontWeight: 700,
          fontSize: 12,
          padding: "6px 8px",
          borderRadius: 8,
          cursor: "pointer",
        }}
      >
        {visible ? "Hide" : "Show"}
      </button>
    </div>
  );
}
