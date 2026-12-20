import type { Metadata } from "next";
import { MerchClient } from "@/components/MerchClient";
import { getPublishedMerch, getPublishedMerchEvents } from "@/lib/merch";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Official Event Merch",
  description:
    "Shop official limited-edition event merch from No Stress Entertainment events via verified bank transfer checkout.",
};

export default async function MerchPage({
  searchParams,
}: {
  searchParams: Promise<{ event?: string }>;
}) {
  const params = await searchParams;
  const initialEventSlug = String(params?.event || "").trim();

  let initialMerch: Awaited<ReturnType<typeof getPublishedMerch>> = [];
  let merchEvents: Awaited<ReturnType<typeof getPublishedMerchEvents>> = [];
  try {
    [initialMerch, merchEvents] = await Promise.all([
      getPublishedMerch(),
      getPublishedMerchEvents(),
    ]);
  } catch (error) {
    console.error("MerchPage load error:", error);
  }

  return (
    <MerchClient
      initialMerch={initialMerch}
      merchEvents={merchEvents}
      initialEventSlug={initialEventSlug}
    />
  );
}
