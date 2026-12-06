import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET() {
  const user = await getCurrentUser();
  return NextResponse.json({ user });
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }
  const body = await req.json();
  const name = String(body.name || user.name).trim();
  const phone = String(body.phone ?? user.phone).trim();
  const organizationName = String(body.organization_name ?? user.organization_name).trim();

  const db = await getDb();
  await db.run(
    "UPDATE users SET name = ?, phone = ?, organization_name = ? WHERE id = ?",
    name,
    phone,
    organizationName,
    user.id
  );

  const updated = await getCurrentUser();
  return NextResponse.json({ user: updated });
}
