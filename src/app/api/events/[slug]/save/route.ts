import { NextResponse } from "next/server";
import { getDb, toPlain } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function POST(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to save events to your wishlist." }, { status: 401 });
  }

  const { slug } = await context.params;
  const db = await getDb();
  const evRow = await db.first("SELECT id FROM events WHERE slug = ?", slug);
  if (!evRow) {
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
  }
  const ev = toPlain<{ id: number }>(evRow);

  const existing = await db.first(
    "SELECT 1 FROM saved_events WHERE user_id = ? AND event_id = ?",
    user.id,
    ev.id
  );

  if (existing) {
    await db.run("DELETE FROM saved_events WHERE user_id = ? AND event_id = ?", user.id, ev.id);
    return NextResponse.json({ saved: false });
  }

  await db.run("INSERT INTO saved_events (user_id, event_id) VALUES (?, ?)", user.id, ev.id);
  return NextResponse.json({ saved: true });
}
