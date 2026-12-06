import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import bcrypt from "bcryptjs";

function resolveWritableDbPath(): string {
  const preferredDir =
    process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
      ? path.join(os.tmpdir(), "nse-data")
      : path.join(process.cwd(), "data");

  try {
    if (!fs.existsSync(preferredDir)) {
      fs.mkdirSync(preferredDir, { recursive: true });
    }
    fs.accessSync(preferredDir, fs.constants.W_OK);
    return path.join(preferredDir, "nostress.db");
  } catch {
    const fallbackDir = path.join(os.tmpdir(), "nse-data");
    if (!fs.existsSync(fallbackDir)) {
      fs.mkdirSync(fallbackDir, { recursive: true });
    }
    return path.join(fallbackDir, "nostress.db");
  }
}

declare global {
  var __nseDb: DatabaseSync | undefined;
  var __nseDbSeeded: boolean | undefined;
}

export function toPlain<T>(row: unknown): T {
  if (!row || typeof row !== "object") return row as T;
  return { ...(row as Record<string, unknown>) } as T;
}

export function toPlainArray<T>(rows: unknown[]): T[] {
  return rows.map((r) => toPlain<T>(r));
}

export function getDb(): DatabaseSync {
  if (!globalThis.__nseDb) {
    const dbPath = resolveWritableDbPath();
    const db = new DatabaseSync(dbPath);
    db.exec("PRAGMA journal_mode = WAL;");
    db.exec("PRAGMA foreign_keys = ON;");
    initSchema(db);
    globalThis.__nseDb = db;
  }

  if (!globalThis.__nseDbSeeded) {
    ensureProductionBootstrap(globalThis.__nseDb);
    ensureFlagshipEvent(globalThis.__nseDb);
    globalThis.__nseDbSeeded = true;
  }

  return globalThis.__nseDb;
}

function initSchema(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      phone TEXT DEFAULT '',
      organization_name TEXT DEFAULT '',
      verified INTEGER NOT NULL DEFAULT 0,
      paystack_subaccount_code TEXT DEFAULT '',
      bank_name TEXT DEFAULT '',
      account_number TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      organizer_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      tagline TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL,
      vibe TEXT NOT NULL DEFAULT 'Turn Up',
      city TEXT NOT NULL DEFAULT 'Lagos',
      venue TEXT NOT NULL,
      address TEXT NOT NULL DEFAULT '',
      event_date TEXT NOT NULL,
      doors_open TEXT NOT NULL DEFAULT '6:00 PM',
      cover_image TEXT NOT NULL DEFAULT '/images/hero-concert.jpg',
      featured INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'published',
      highlights_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (organizer_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS ticket_tiers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      price_ngn INTEGER NOT NULL,
      quantity_total INTEGER NOT NULL,
      quantity_sold INTEGER NOT NULL DEFAULT 0,
      perks_json TEXT NOT NULL DEFAULT '[]',
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reference TEXT NOT NULL UNIQUE,
      user_id INTEGER,
      buyer_name TEXT NOT NULL,
      buyer_email TEXT NOT NULL,
      buyer_phone TEXT DEFAULT '',
      event_id INTEGER NOT NULL,
      tier_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL,
      unit_price_ngn INTEGER NOT NULL,
      service_fee_ngn INTEGER NOT NULL,
      total_ngn INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'NGN',
      payment_status TEXT NOT NULL DEFAULT 'pending',
      payment_channel TEXT NOT NULL DEFAULT 'paystack',
      paystack_access_code TEXT DEFAULT '',
      paid_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (event_id) REFERENCES events(id),
      FOREIGN KEY (tier_id) REFERENCES ticket_tiers(id)
    );

    CREATE TABLE IF NOT EXISTS tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_code TEXT NOT NULL UNIQUE,
      order_id INTEGER NOT NULL,
      event_id INTEGER NOT NULL,
      tier_id INTEGER NOT NULL,
      user_id INTEGER,
      holder_name TEXT NOT NULL,
      holder_email TEXT NOT NULL,
      checked_in INTEGER NOT NULL DEFAULT 0,
      checked_in_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (order_id) REFERENCES orders(id),
      FOREIGN KEY (event_id) REFERENCES events(id),
      FOREIGN KEY (tier_id) REFERENCES ticket_tiers(id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS saved_events (
      user_id INTEGER NOT NULL,
      event_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, event_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS payouts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      organizer_id INTEGER NOT NULL,
      amount_ngn INTEGER NOT NULL,
      bank_name TEXT NOT NULL,
      account_number TEXT NOT NULL,
      reference TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'paid',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (organizer_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS newsletter_subscribers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      name TEXT DEFAULT '',
      favorite_vibe TEXT DEFAULT 'All Vibes',
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS newsletter_campaigns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      subject TEXT NOT NULL,
      preview_text TEXT NOT NULL DEFAULT '',
      body_html TEXT NOT NULL,
      target_vibe TEXT NOT NULL DEFAULT 'All Vibes',
      recipient_count INTEGER NOT NULL DEFAULT 0,
      sent_by INTEGER,
      sent_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (sent_by) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT DEFAULT '',
      channel TEXT NOT NULL DEFAULT 'web_form',
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'unread',
      admin_note TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS paystack_webhooks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_type TEXT NOT NULL,
      reference TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      verified INTEGER NOT NULL DEFAULT 1,
      processed INTEGER NOT NULL DEFAULT 1,
      received_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

function ensureProductionBootstrap(db: DatabaseSync) {
  const configuredEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase() || "";
  const configuredPassword = process.env.ADMIN_PASSWORD?.trim() || "";
  const configuredName =
    process.env.ADMIN_NAME?.trim() || "No Stress Entertainment HQ";

  const existingAdmin = db
    .prepare("SELECT id, email FROM users WHERE role = 'admin' LIMIT 1")
    .get() as { id: number; email: string } | undefined;

  if (!existingAdmin) {
    const email = configuredEmail || "admin@nostress.ng";
    const initialPassword =
      configuredPassword || crypto.randomBytes(32).toString("hex");
    const passwordHash = bcrypt.hashSync(initialPassword, 10);

    db.prepare(`
      INSERT INTO users (name, email, password_hash, role, phone, organization_name, verified, paystack_subaccount_code, bank_name, account_number)
      VALUES (?, ?, ?, 'admin', '+234 803 083 4373', 'No Stress Entertainment HQ', 1, '', '', '')
    `).run(configuredName, email, passwordHash);
    return;
  }

  if (configuredPassword) {
    const nextEmail = configuredEmail || existingAdmin.email;
    const passwordHash = bcrypt.hashSync(configuredPassword, 10);
    db.prepare(
      "UPDATE users SET name = ?, email = ?, password_hash = ? WHERE id = ?"
    ).run(configuredName, nextEmail, passwordHash, existingAdmin.id);
  }
}

function ensureFlagshipEvent(db: DatabaseSync) {
  const existing = db
    .prepare("SELECT id FROM events WHERE slug = ?")
    .get("vickijazz-live-2") as { id: number } | undefined;

  if (existing) return;

  const admin = db
    .prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1")
    .get() as { id: number } | undefined;
  const organizerId = admin ? Number(admin.id) : 1;

  db.prepare("UPDATE events SET featured = 0 WHERE slug != ?").run("vickijazz-live-2");

  const res = db
    .prepare(
      `INSERT INTO events (slug, organizer_id, title, tagline, description, vibe, city, venue, address, event_date, doors_open, cover_image, featured, status, highlights_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'published', ?)`
    )
    .run(
      "vickijazz-live-2",
      organizerId,
      "Vickijazz Live 2.0",
      "Packaged by No Stress Ent. × Inimex Ent. — Live concert experience in Bayelsa.",
      "No Stress Entertainment and Inimex Entertainment present Vickijazz Live 2.0 on December 23, 2026 in Bayelsa. Experience a high-energy live performance, full live band, surprise guest appearances, and zero-queue QR gate entry. For sponsorship & inquiries: +234 803 083 4373.",
      "Live Music",
      "Bayelsa",
      "Bayelsa (Venue TBA)",
      "Yenagoa, Bayelsa State — Sponsorship & Inquiries: +234 803 083 4373",
      "2026-12-23T18:00:00.000Z",
      "6:00 PM",
      "/images/event-vickijazz-live-2.jpg",
      JSON.stringify([
        "Headliner: Vickijazz Live 2.0",
        "Packaged by No Stress Ent. & Inimex Ent.",
        "Live Band & Surprise Guest Performances",
        "Instant QR Express Gate Entry",
      ])
    );

  const eventId = Number(res.lastInsertRowid);
  db.prepare(
    `INSERT INTO ticket_tiers (event_id, name, description, price_ngn, quantity_total, quantity_sold, perks_json)
     VALUES (?, ?, ?, 0, 1000, 0, ?)`
  ).run(
    eventId,
    "Free General Entry",
    "Complimentary concert admission — register for your instant QR gate pass.",
    JSON.stringify(["Free Concert Entry", "Fast-Track QR Pass"])
  );
}
