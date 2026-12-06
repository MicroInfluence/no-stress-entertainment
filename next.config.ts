import os from "node:os";
import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

function getLocalLanIps(): string[] {
  const ips = new Set<string>(["127.0.0.1", "192.168.3.10"]);
  const nets = os.networkInterfaces();
  for (const entries of Object.values(nets)) {
    if (!entries) continue;
    for (const net of entries) {
      if (net.family === "IPv4" && !net.internal && net.address) {
        ips.add(net.address);
      }
    }
  }
  return Array.from(ips);
}

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  allowedDevOrigins: [
    "localhost",
    "*.localhost",
    "nse.com",
    "*.nse.com",
    "nostress.ng",
    "*.nostress.ng",
    ...getLocalLanIps(),
  ],
};

export default nextConfig;

if (process.env.NODE_ENV === "development") {
  initOpenNextCloudflareForDev();
}
