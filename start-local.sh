#!/usr/bin/env bash
set -e

cd "$(dirname "$0")"

echo "============================================================"
echo "  NO STRESS ENTERTAINMENT — LOCAL FULL-STACK APP"
echo "============================================================"

if ! command -v node >/dev/null 2>&1; then
  echo "[ERROR] Node.js is not installed."
  echo "Install Node.js 22 LTS or newer from https://nodejs.org/"
  exit 1
fi

echo "Detected Node.js $(node -v) (Requires v22.5+ for built-in SQLite)"

if [ ! -f ".env.local" ] && [ -f ".env.example" ]; then
  cp .env.example .env.local
  echo "Created .env.local from .env.example (Local Sandbox Mode ready)."
fi

if [ ! -d "node_modules" ]; then
  echo "Installing local npm packages (first-time setup)..."
  npm install
fi

WIFI_IP=$(ipconfig getifaddr en0 2>/dev/null || hostname -I 2>/dev/null | awk '{print $1}' || echo "127.0.0.1")

echo ""
echo "============================================================"
echo "  On this computer:   http://localhost:3000"
echo "  On Home Wi-Fi:      http://${WIFI_IP}:3000"
echo "  Press Ctrl+C to stop."
echo "============================================================"
echo ""

npx next dev --hostname 0.0.0.0 --port 3000
