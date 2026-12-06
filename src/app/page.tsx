import React from "react";
import { getPublishedHomeEvents } from "@/lib/events";
import { HomeClient } from "@/components/HomeClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const initialEvents = await getPublishedHomeEvents();
  return <HomeClient initialEvents={initialEvents} initialNowMs={Date.now()} />;
}
