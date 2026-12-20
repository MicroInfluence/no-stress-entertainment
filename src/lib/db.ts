import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { getCloudflareContext } from "@opennextjs/cloudflare";

export interface SqlRunResult {
  lastInsertRowid: number;
  changes: number;
}

export interface DbClient {
  first<T = Record<string, unknown>>(sql: string, ...params: unknown[]): Promise<T | null>;
  all<T = Record<string, unknown>>(sql: string, ...params: unknown[]): Promise<T[]>;
  run(sql: string, ...params: unknown[]): Promise<SqlRunResult>;
}

declare global {
  var __nseD1Ready: boolean | undefined;
  var __nseLocalSqlite: unknown | undefined;
  var __nseLocalSqliteReady: boolean | undefined;
}

export function toPlain<T>(row: unknown): T {
  if (!row || typeof row !== "object") return row as T;
  return { ...(row as Record<string, unknown>) } as T;
}

export function toPlainArray<T>(rows: unknown[]): T[] {
  return rows.map((r) => toPlain<T>(r));
}

function sanitizeParams(params: unknown[]): unknown[] {
  return params.map((p) => (p === undefined ? null : p));
}

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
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
  )`,
  `CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    organizer_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    tagline TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL,
    vibe TEXT NOT NULL DEFAULT 'Parties',
    city TEXT NOT NULL DEFAULT 'Lagos',
    venue TEXT NOT NULL,
    address TEXT NOT NULL DEFAULT '',
    event_date TEXT NOT NULL,
    doors_open TEXT NOT NULL DEFAULT '6:00 PM',
    cover_image TEXT NOT NULL DEFAULT '',
    gallery_images_json TEXT NOT NULL DEFAULT '[]',
    performers_json TEXT NOT NULL DEFAULT '[]',
    featured INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'published',
    highlights_json TEXT NOT NULL DEFAULT '[]',
    pending_changes_json TEXT DEFAULT NULL,
    review_note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (organizer_id) REFERENCES users(id)
  )`,
  `CREATE TABLE IF NOT EXISTS ticket_tiers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    price_ngn INTEGER NOT NULL,
    quantity_total INTEGER NOT NULL,
    quantity_sold INTEGER NOT NULL DEFAULT 0,
    perks_json TEXT NOT NULL DEFAULT '[]',
    FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS orders (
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
    payment_channel TEXT NOT NULL DEFAULT 'bank_transfer',
    paystack_access_code TEXT DEFAULT '',
    transfer_bank TEXT NOT NULL DEFAULT '',
    transfer_sender_name TEXT NOT NULL DEFAULT '',
    transfer_note TEXT NOT NULL DEFAULT '',
    transfer_receipt_url TEXT NOT NULL DEFAULT '',
    paid_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (event_id) REFERENCES events(id),
    FOREIGN KEY (tier_id) REFERENCES ticket_tiers(id)
  )`,
  `CREATE TABLE IF NOT EXISTS tickets (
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
  )`,
  `CREATE TABLE IF NOT EXISTS saved_events (
    user_id INTEGER NOT NULL,
    event_id INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, event_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS payouts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    organizer_id INTEGER NOT NULL,
    amount_ngn INTEGER NOT NULL,
    bank_name TEXT NOT NULL,
    account_number TEXT NOT NULL,
    reference TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL DEFAULT 'paid',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (organizer_id) REFERENCES users(id)
  )`,
  `CREATE TABLE IF NOT EXISTS newsletter_subscribers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    name TEXT DEFAULT '',
    favorite_vibe TEXT DEFAULT 'All Vibes',
    status TEXT NOT NULL DEFAULT 'active',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS newsletter_campaigns (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    subject TEXT NOT NULL,
    preview_text TEXT NOT NULL DEFAULT '',
    body_html TEXT NOT NULL,
    target_vibe TEXT NOT NULL DEFAULT 'All Vibes',
    recipient_count INTEGER NOT NULL DEFAULT 0,
    sent_by INTEGER,
    sent_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (sent_by) REFERENCES users(id)
  )`,
  `CREATE TABLE IF NOT EXISTS contact_messages (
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
  )`,
  `CREATE TABLE IF NOT EXISTS paystack_webhooks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_type TEXT NOT NULL,
    reference TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    verified INTEGER NOT NULL DEFAULT 1,
    processed INTEGER NOT NULL DEFAULT 1,
    received_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS media_assets (
    key TEXT PRIMARY KEY,
    content_type TEXT NOT NULL,
    data_base64 TEXT NOT NULL,
    uploaded_by INTEGER,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS rate_limits (
    rate_key TEXT PRIMARY KEY,
    count INTEGER NOT NULL DEFAULT 1,
    reset_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at INTEGER NOT NULL,
    used INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS merch_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    event_id INTEGER NOT NULL,
    organizer_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    price_ngn INTEGER NOT NULL,
    stock_total INTEGER NOT NULL DEFAULT 100,
    stock_sold INTEGER NOT NULL DEFAULT 0,
    sizes_json TEXT NOT NULL DEFAULT '["S","M","L","XL","XXL"]',
    variants_json TEXT NOT NULL DEFAULT '[]',
    images_json TEXT NOT NULL DEFAULT '[]',
    fulfillment_note TEXT NOT NULL DEFAULT 'Pickup at the event merch desk or coordinate delivery via WhatsApp after verification.',
    status TEXT NOT NULL DEFAULT 'published',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
    FOREIGN KEY (organizer_id) REFERENCES users(id)
  )`,
  `CREATE TABLE IF NOT EXISTS merch_orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reference TEXT NOT NULL UNIQUE,
    user_id INTEGER,
    merch_id INTEGER NOT NULL,
    event_id INTEGER NOT NULL,
    buyer_name TEXT NOT NULL,
    buyer_email TEXT NOT NULL,
    buyer_phone TEXT NOT NULL DEFAULT '',
    selected_variant TEXT NOT NULL DEFAULT '',
    selected_size TEXT NOT NULL DEFAULT '',
    quantity INTEGER NOT NULL DEFAULT 1,
    unit_price_ngn INTEGER NOT NULL,
    service_fee_ngn INTEGER NOT NULL DEFAULT 0,
    total_ngn INTEGER NOT NULL,
    delivery_method TEXT NOT NULL DEFAULT 'venue_pickup',
    delivery_address TEXT NOT NULL DEFAULT '',
    payment_status TEXT NOT NULL DEFAULT 'pending_transfer',
    payment_channel TEXT NOT NULL DEFAULT 'bank_transfer',
    transfer_bank TEXT NOT NULL DEFAULT '',
    transfer_sender_name TEXT NOT NULL DEFAULT '',
    transfer_note TEXT NOT NULL DEFAULT '',
    transfer_receipt_url TEXT NOT NULL DEFAULT '',
    pickup_code TEXT NOT NULL DEFAULT '',
    fulfilled INTEGER NOT NULL DEFAULT 0,
    paid_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (merch_id) REFERENCES merch_items(id),
    FOREIGN KEY (event_id) REFERENCES events(id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_events_status_featured_date ON events (status, featured DESC, event_date ASC)`,
  `CREATE INDEX IF NOT EXISTS idx_ticket_tiers_event_id ON ticket_tiers (event_id)`,
  `CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders (user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_orders_buyer_email_lower ON orders (LOWER(buyer_email))`,
  `CREATE INDEX IF NOT EXISTS idx_tickets_order_id ON tickets (order_id)`,
  `CREATE INDEX IF NOT EXISTS idx_tickets_user_id ON tickets (user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_tickets_holder_email_lower ON tickets (LOWER(holder_email))`,
  `CREATE INDEX IF NOT EXISTS idx_tickets_event_id ON tickets (event_id)`,
  `CREATE INDEX IF NOT EXISTS idx_merch_items_event_status ON merch_items (event_id, status)`,
  `CREATE INDEX IF NOT EXISTS idx_merch_orders_merch_id ON merch_orders (merch_id)`,
  `CREATE INDEX IF NOT EXISTS idx_merch_orders_event_id ON merch_orders (event_id)`,
  `CREATE INDEX IF NOT EXISTS idx_merch_orders_buyer_email_lower ON merch_orders (LOWER(buyer_email))`,
];

async function ensureD1Bootstrap(d1: D1Database, envMap: Record<string, unknown>) {
  if (globalThis.__nseD1Ready) return;

  let needsInit = false;
  try {
    const existing = await d1
      .prepare("SELECT id FROM events WHERE slug = ? LIMIT 1")
      .bind("vickijazz-live-2")
      .first<{ id: number }>();
    if (!existing) needsInit = true;
  } catch {
    needsInit = true;
  }

  // Ensure review and bank transfer columns exist on pre-existing D1 databases
  if (!needsInit) {
    try {
      await d1.prepare("SELECT pending_changes_json, review_note FROM events LIMIT 1").first();
    } catch {
      try {
        await d1.prepare("ALTER TABLE events ADD COLUMN pending_changes_json TEXT DEFAULT NULL").run();
      } catch {
        // Column already exists
      }
      try {
        await d1.prepare("ALTER TABLE events ADD COLUMN review_note TEXT NOT NULL DEFAULT ''").run();
      } catch {
        // Column already exists
      }
    }
    try {
      await d1.prepare("SELECT performers_json, gallery_images_json FROM events LIMIT 1").first();
    } catch {
      try {
        await d1.prepare("ALTER TABLE events ADD COLUMN performers_json TEXT NOT NULL DEFAULT '[]'").run();
      } catch {
        // Column already exists
      }
      try {
        await d1.prepare("ALTER TABLE events ADD COLUMN gallery_images_json TEXT NOT NULL DEFAULT '[]'").run();
      } catch {
        // Column already exists
      }
    }
    try {
      await d1.prepare("SELECT transfer_bank, transfer_sender_name, transfer_note, transfer_receipt_url FROM orders LIMIT 1").first();
    } catch {
      for (const col of [
        "ALTER TABLE orders ADD COLUMN transfer_bank TEXT NOT NULL DEFAULT ''",
        "ALTER TABLE orders ADD COLUMN transfer_sender_name TEXT NOT NULL DEFAULT ''",
        "ALTER TABLE orders ADD COLUMN transfer_note TEXT NOT NULL DEFAULT ''",
        "ALTER TABLE orders ADD COLUMN transfer_receipt_url TEXT NOT NULL DEFAULT ''",
      ]) {
        try {
          await d1.prepare(col).run();
        } catch {
          // Column already exists
        }
      }
    }
    try {
      await d1.prepare("SELECT key FROM media_assets LIMIT 1").first();
    } catch {
      await d1
        .prepare(
          `CREATE TABLE IF NOT EXISTS media_assets (
            key TEXT PRIMARY KEY,
            content_type TEXT NOT NULL,
            data_base64 TEXT NOT NULL,
            uploaded_by INTEGER,
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
          )`
        )
        .run();
    }
    try {
      await d1.prepare("SELECT rate_key FROM rate_limits LIMIT 1").first();
    } catch {
      await d1
        .prepare(
          `CREATE TABLE IF NOT EXISTS rate_limits (
            rate_key TEXT PRIMARY KEY,
            count INTEGER NOT NULL DEFAULT 1,
            reset_at INTEGER NOT NULL
          )`
        )
        .run();
    }
    try {
      await d1.prepare("SELECT id FROM password_reset_tokens LIMIT 1").first();
    } catch {
      await d1
        .prepare(
          `CREATE TABLE IF NOT EXISTS password_reset_tokens (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            token_hash TEXT NOT NULL UNIQUE,
            expires_at INTEGER NOT NULL,
            used INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
          )`
        )
        .run();
    }
    try {
      await d1.prepare("SELECT id FROM merch_items LIMIT 1").first();
    } catch {
      await d1
        .prepare(
          `CREATE TABLE IF NOT EXISTS merch_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            slug TEXT NOT NULL UNIQUE,
            event_id INTEGER NOT NULL,
            organizer_id INTEGER NOT NULL,
            title TEXT NOT NULL,
            description TEXT NOT NULL DEFAULT '',
            price_ngn INTEGER NOT NULL,
            stock_total INTEGER NOT NULL DEFAULT 100,
            stock_sold INTEGER NOT NULL DEFAULT 0,
            sizes_json TEXT NOT NULL DEFAULT '["S","M","L","XL","XXL"]',
            variants_json TEXT NOT NULL DEFAULT '[]',
            images_json TEXT NOT NULL DEFAULT '[]',
            fulfillment_note TEXT NOT NULL DEFAULT 'Pickup at the event merch desk or coordinate delivery via WhatsApp after verification.',
            status TEXT NOT NULL DEFAULT 'published',
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
            FOREIGN KEY (organizer_id) REFERENCES users(id)
          )`
        )
        .run();
      await d1
        .prepare(
          "CREATE INDEX IF NOT EXISTS idx_merch_items_event_status ON merch_items (event_id, status)"
        )
        .run();
    }
    try {
      await d1.prepare("SELECT id FROM merch_orders LIMIT 1").first();
    } catch {
      await d1
        .prepare(
          `CREATE TABLE IF NOT EXISTS merch_orders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            reference TEXT NOT NULL UNIQUE,
            user_id INTEGER,
            merch_id INTEGER NOT NULL,
            event_id INTEGER NOT NULL,
            buyer_name TEXT NOT NULL,
            buyer_email TEXT NOT NULL,
            buyer_phone TEXT NOT NULL DEFAULT '',
            selected_variant TEXT NOT NULL DEFAULT '',
            selected_size TEXT NOT NULL DEFAULT '',
            quantity INTEGER NOT NULL DEFAULT 1,
            unit_price_ngn INTEGER NOT NULL,
            service_fee_ngn INTEGER NOT NULL DEFAULT 0,
            total_ngn INTEGER NOT NULL,
            delivery_method TEXT NOT NULL DEFAULT 'venue_pickup',
            delivery_address TEXT NOT NULL DEFAULT '',
            payment_status TEXT NOT NULL DEFAULT 'pending_transfer',
            payment_channel TEXT NOT NULL DEFAULT 'bank_transfer',
            transfer_bank TEXT NOT NULL DEFAULT '',
            transfer_sender_name TEXT NOT NULL DEFAULT '',
            transfer_note TEXT NOT NULL DEFAULT '',
            transfer_receipt_url TEXT NOT NULL DEFAULT '',
            pickup_code TEXT NOT NULL DEFAULT '',
            fulfilled INTEGER NOT NULL DEFAULT 0,
            paid_at TEXT,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (user_id) REFERENCES users(id),
            FOREIGN KEY (merch_id) REFERENCES merch_items(id),
            FOREIGN KEY (event_id) REFERENCES events(id)
          )`
        )
        .run();
      await d1
        .prepare(
          "CREATE INDEX IF NOT EXISTS idx_merch_orders_merch_id ON merch_orders (merch_id)"
        )
        .run();
      await d1
        .prepare(
          "CREATE INDEX IF NOT EXISTS idx_merch_orders_event_id ON merch_orders (event_id)"
        )
        .run();
      await d1
        .prepare(
          "CREATE INDEX IF NOT EXISTS idx_merch_orders_buyer_email_lower ON merch_orders (LOWER(buyer_email))"
        )
        .run();
    }
  }

  const configuredEmail = String(
    envMap.ADMIN_EMAIL || process.env.ADMIN_EMAIL || ""
  )
    .trim()
    .toLowerCase();
  const configuredPassword = String(
    envMap.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD || ""
  ).trim();
  const configuredName =
    String(envMap.ADMIN_NAME || process.env.ADMIN_NAME || "").trim() ||
    "No Stress Entertainment HQ";

  if (needsInit) {
    await d1.batch(SCHEMA_STATEMENTS.map((stmt) => d1.prepare(stmt)));

    const existingAdmin = await d1
      .prepare("SELECT id, email FROM users WHERE role = 'admin' LIMIT 1")
      .first<{ id: number; email: string }>();

    if (!existingAdmin) {
      const email = configuredEmail || "admin@nostressentertainment.com";
      const initialPassword =
        configuredPassword || crypto.randomBytes(32).toString("hex");
      const passwordHash = bcrypt.hashSync(initialPassword, 10);
      await d1
        .prepare(
          `INSERT INTO users (name, email, password_hash, role, phone, organization_name, verified, paystack_subaccount_code, bank_name, account_number)
           VALUES (?, ?, ?, 'admin', '+234 814 735 7287', 'No Stress Entertainment HQ', 1, '', '', '')`
        )
        .bind(configuredName, email, passwordHash)
        .run();
    }
  }

  const officialEvents = [
    {
      slug: "vickijazz-live-2",
      title: "Vickijazz Live 2.0",
      tagline: "Packaged by No Stress Ent. x Inimex Ent. Live at Cherryl Lounge, Yenagoa.",
      description:
        "No Stress Entertainment and Inimex Entertainment present Vickijazz Live 2.0 on December 23, 2026 at Cherryl Lounge, Nikton Road, Kpansia, Yenagoa, Bayelsa State. Red Carpet begins at 5:30 PM and the Main Event kicks off at 6:00 PM. Experience a high-energy live performance, full live band, surprise guest appearances, and zero-queue QR gate entry.",
      vibe: "Live Music",
      city: "Bayelsa",
      venue: "Cherryl Lounge",
      address: "Cherryl Lounge, Nikton Road, Kpansia, Yenagoa, Bayelsa State",
      eventDate: "2026-12-23T17:00:00.000Z",
      doorsOpen: "Red Carpet 5:30 PM | Main Event 6:00 PM",
      coverImage: "/images/event-vickijazz-live-2.jpg",
      featured: 1,
      performers: ["Vickijazz"],
      highlights: [
        "Headliner: Vickijazz Live 2.0",
        "Red Carpet: 5:30 PM | Main Event: 6:00 PM",
        "Packaged by No Stress Ent. & Inimex Ent.",
        "Live Band, Surprise Guests & Express QR Entry",
      ],
      tiers: [
        {
          name: "Regular",
          description: "Standard concert admission with instant QR gate pass.",
          price: 5000,
          total: 500,
          perks: ["General Concert Entry", "Fast-Track QR Pass"],
        },
        {
          name: "VIP",
          description: "Elevated VIP lounge access with priority check-in.",
          price: 20000,
          total: 150,
          perks: ["VIP Lounge Access", "Priority Express QR Entry", "Dedicated Bar Access"],
        },
        {
          name: "Table for 4",
          description: "Reserved VIP table seating for 4 guests with bottle service.",
          price: 100000,
          total: 25,
          perks: ["Reserved Table for 4", "Bottle Service", "Host Escort & Express QR Entry"],
        },
      ],
    },
    {
      slug: "obele-block-party-4",
      title: "Obele Block Party 4.0",
      tagline: "No Stress Entertainment x Obele Bigboys present Music, Dance, and Comedy.",
      description:
        "No Stress Entertainment and Obele Bigboys present Obele Block Party 4.0 on December 31, 2026 at Obele Street, Bayelsa. Ring in the New Year with non-stop music, dance, comedy, and instant QR gate entry.",
      vibe: "Parties",
      city: "Bayelsa",
      venue: "Obele Street",
      address: "Obele Street, Bayelsa State",
      eventDate: "2026-12-31T22:30:00.000Z",
      doorsOpen: "11:30 PM",
      coverImage: "/images/event-obele-block-party-4.jpg",
      featured: 0,
      highlights: [
        "No Stress Entertainment x Obele Bigboys",
        "Music, Dance & Comedy",
        "New Year's Eve Block Party (11:30 PM)",
        "Express QR Gate Entry",
      ],
      tiers: [
        {
          name: "General Block Entry",
          description: "Complimentary New Year's Eve block party admission with instant QR pass.",
          price: 0,
          total: 1000,
          perks: ["Block Party Access", "Fast-Track QR Pass"],
        },
      ],
    },
    {
      slug: "prime-time-v2",
      title: "Prime Time V2",
      tagline: "No Stress Entertainment Ltd presents Prime Time V2 (18+). Coming Soon.",
      description:
        "No Stress Entertainment Ltd presents Prime Time V2 (18+). New date, venue, DJ lineup, and VIP table packages coming soon. Register for early access updates and official ticket drops.",
      vibe: "Clubs",
      city: "Lagos",
      venue: "Coming Soon",
      address: "Coming Soon",
      eventDate: "COMING_SOON",
      doorsOpen: "Coming Soon",
      coverImage: "/images/event-prime-time-v2.jpg",
      featured: 0,
      highlights: [
        "18+ Club & Party Experience",
        "Presented by No Stress Entertainment Ltd",
        "New Date, Venue & Lineup Coming Soon",
        "Early Access Drop Announcements",
      ],
      tiers: [
        {
          name: "Early Access Pass (Coming Soon)",
          description: "Coming Soon. Early access registration for Prime Time V2.",
          price: 0,
          total: 500,
          perks: ["Coming Soon Early Access", "Priority Drop Notice"],
        },
      ],
    },
  ];

  const adminForSeed = await d1
    .prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1")
    .first<{ id: number }>();
  const seedOrgId = adminForSeed ? Number(adminForSeed.id) : 1;

  for (const ev of officialEvents) {
    const found = await d1
      .prepare("SELECT id FROM events WHERE slug = ? LIMIT 1")
      .bind(ev.slug)
      .first<{ id: number }>();
    if (found) continue;

    const evRes = await d1
      .prepare(
        `INSERT INTO events (slug, organizer_id, title, tagline, description, vibe, city, venue, address, event_date, doors_open, cover_image, gallery_images_json, performers_json, featured, status, highlights_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, ?, 'published', ?)`
      )
      .bind(
        ev.slug,
        seedOrgId,
        ev.title,
        ev.tagline,
        ev.description,
        ev.vibe,
        ev.city,
        ev.venue,
        ev.address,
        ev.eventDate,
        ev.doorsOpen,
        ev.coverImage,
        JSON.stringify("performers" in ev && Array.isArray(ev.performers) ? ev.performers : []),
        ev.featured,
        JSON.stringify(ev.highlights)
      )
      .run();

    const eventId = Number(evRes.meta?.last_row_id ?? 1);
    for (const tier of ev.tiers) {
      await d1
        .prepare(
          `INSERT INTO ticket_tiers (event_id, name, description, price_ngn, quantity_total, quantity_sold, perks_json)
           VALUES (?, ?, ?, ?, ?, 0, ?)`
        )
        .bind(
          eventId,
          tier.name,
          tier.description,
          tier.price,
          tier.total,
          JSON.stringify(tier.perks)
        )
        .run();
    }
  }

  // Ensure Obele Block Party 4.0 location is Bayelsa on existing local DBs
  await d1
    .prepare(
      "UPDATE events SET city = 'Bayelsa', address = 'Obele Street, Bayelsa State' WHERE slug = 'obele-block-party-4' AND city != 'Bayelsa'"
    )
    .run();

  if (!needsInit && configuredPassword) {
    const existingAdmin = await d1
      .prepare("SELECT id, email FROM users WHERE role = 'admin' LIMIT 1")
      .first<{ id: number; email: string }>();
    if (existingAdmin) {
      const nextEmail = configuredEmail || existingAdmin.email;
      const passwordHash = bcrypt.hashSync(configuredPassword, 10);
      await d1
        .prepare("UPDATE users SET name = ?, email = ?, password_hash = ? WHERE id = ?")
        .bind(configuredName, nextEmail, passwordHash, existingAdmin.id)
        .run();
    }
  }

  // Idempotently seed official Vickijazz Live 2.0 T-Shirt merch if missing
  const vickijazzEvent = await d1
    .prepare("SELECT id, organizer_id FROM events WHERE slug = ? LIMIT 1")
    .bind("vickijazz-live-2")
    .first<{ id: number; organizer_id: number }>();

  if (vickijazzEvent) {
    const existingMerch = await d1
      .prepare("SELECT id FROM merch_items WHERE slug = ? LIMIT 1")
      .bind("vickijazz-live-2-official-tee")
      .first<{ id: number }>();

    if (!existingMerch) {
      const variants = [
        { name: "White", image: "/images/merch-vickijazz-tee-white.jpg" },
        { name: "Black", image: "/images/merch-vickijazz-tee-black.jpg" },
      ];
      const images = [
        "/images/merch-vickijazz-tee-white.jpg",
        "/images/merch-vickijazz-tee-black.jpg",
      ];
      await d1
        .prepare(
          `INSERT INTO merch_items (slug, event_id, organizer_id, title, description, price_ngn, stock_total, stock_sold, sizes_json, variants_json, images_json, fulfillment_note, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, 'published')`
        )
        .bind(
          "vickijazz-live-2-official-tee",
          Number(vickijazzEvent.id),
          Number(vickijazzEvent.organizer_id),
          "Vickijazz Live 2.0 Official T-Shirt",
          "Official limited-edition Vickijazz Live 2.0 heavyweight cotton tee featuring the signature magenta Vickijazz Live 2.0 print. Available in crisp White and Jet Black. Pick up at the Cherryl Lounge merch desk on event night or arrange delivery with our team after verification.",
          15000,
          200,
          JSON.stringify(["S", "M", "L", "XL", "XXL"]),
          JSON.stringify(variants),
          JSON.stringify(images),
          "Free pickup at Cherryl Lounge merch desk on Dec 23, 2026 or coordinate delivery via WhatsApp after payment verification."
        )
        .run();
    }
  }

  // Idempotently backfill Vickijazz performer on existing databases
  await d1
    .prepare(
      `UPDATE events SET performers_json = '["Vickijazz"]'
       WHERE slug = 'vickijazz-live-2' AND (performers_json IS NULL OR performers_json = '' OR performers_json = '[]')`
    )
    .run();

  globalThis.__nseD1Ready = true;
}

interface LocalSqliteStatement {
  get(...params: unknown[]): unknown;
  all(...params: unknown[]): unknown[];
  run(...params: unknown[]): { lastInsertRowid?: number | bigint; changes?: number | bigint };
}

interface LocalSqliteDatabase {
  exec(sql: string): void;
  prepare(sql: string): LocalSqliteStatement;
}

async function createLocalDevD1Shim(): Promise<D1Database> {
  if (process.env.NODE_ENV !== "development") {
    throw new Error("Local SQLite shim is only permitted in development mode.");
  }

  let sqliteDb = globalThis.__nseLocalSqlite as LocalSqliteDatabase | undefined;
  if (!sqliteDb) {
    const sqliteSpec = ["node", "sqlite"].join(":");
    const fsSpec = ["node", "fs"].join(":");
    const pathSpec = ["node", "path"].join(":");

    const [sqliteMod, fsMod, pathMod] = await Promise.all([
      import(/* webpackIgnore: true */ sqliteSpec),
      import(/* webpackIgnore: true */ fsSpec),
      import(/* webpackIgnore: true */ pathSpec),
    ]);

    const dataDir = pathMod.join(process.cwd(), "data");
    fsMod.mkdirSync(dataDir, { recursive: true });
    const dbPath = pathMod.join(dataDir, "local-dev.db");

    const DatabaseSyncCtor = sqliteMod.DatabaseSync as new (p: string) => LocalSqliteDatabase;
    sqliteDb = new DatabaseSyncCtor(dbPath);
    sqliteDb.exec("PRAGMA foreign_keys = ON;");
    globalThis.__nseLocalSqlite = sqliteDb;
  }

  const dbInstance = sqliteDb;

  const makePrepared = (sql: string, boundParams: unknown[] = []) => ({
    bind(...params: unknown[]) {
      return makePrepared(sql, sanitizeParams(params));
    },
    async first<T = Record<string, unknown>>(colName?: string): Promise<T | null> {
      const stmt = dbInstance.prepare(sql);
      const row = stmt.get(...boundParams) as Record<string, unknown> | undefined;
      if (!row) return null;
      const plain = toPlain<Record<string, unknown>>(row);
      if (colName) return (plain[colName] ?? null) as T | null;
      return plain as T;
    },
    async all<T = Record<string, unknown>>() {
      const stmt = dbInstance.prepare(sql);
      const rows = stmt.all(...boundParams);
      return {
        results: toPlainArray<T>(rows),
        success: true,
        meta: {},
      };
    },
    async run() {
      const stmt = dbInstance.prepare(sql);
      const info = stmt.run(...boundParams);
      return {
        results: [],
        success: true,
        meta: {
          last_row_id: Number(info.lastInsertRowid ?? 0),
          changes: Number(info.changes ?? 0),
        },
      };
    },
  });

  const shim = {
    prepare(sql: string) {
      return makePrepared(sql);
    },
    async batch(stmts: Array<{ run: () => Promise<unknown> }>) {
      const results: unknown[] = [];
      for (const s of stmts) {
        results.push(await s.run());
      }
      return results;
    },
    async exec(sql: string) {
      dbInstance.exec(sql);
      return { count: 1, duration: 0 };
    },
  };

  return shim as unknown as D1Database;
}

export async function getDb(): Promise<DbClient> {
  let d1: D1Database | undefined;
  let envMap: Record<string, unknown> = {};

  const forceLocalSqlite =
    process.env.NODE_ENV === "development" && process.env.NSE_LOCAL_SQLITE === "1";

  if (!forceLocalSqlite) {
    try {
      const { env } = await getCloudflareContext({ async: true });
      envMap = env as unknown as Record<string, unknown>;
      d1 = envMap.DB as D1Database | undefined;
    } catch (err) {
      if (process.env.NODE_ENV !== "development") {
        throw err;
      }
    }
  }

  if (!d1 && process.env.NODE_ENV === "development") {
    d1 = await createLocalDevD1Shim();
    envMap = { ...process.env };
  }

  if (!d1) {
    throw new Error(
      "Cloudflare D1 binding `DB` is not configured. Check wrangler.jsonc d1_databases."
    );
  }

  await ensureD1Bootstrap(d1, envMap);

  return {
    async first<T = Record<string, unknown>>(sql: string, ...params: unknown[]): Promise<T | null> {
      const row = await d1
        .prepare(sql)
        .bind(...sanitizeParams(params))
        .first<T>();
      return row ? toPlain<T>(row) : null;
    },
    async all<T = Record<string, unknown>>(sql: string, ...params: unknown[]): Promise<T[]> {
      const res = await d1
        .prepare(sql)
        .bind(...sanitizeParams(params))
        .all<T>();
      return toPlainArray<T>(res.results ?? []);
    },
    async run(sql: string, ...params: unknown[]): Promise<SqlRunResult> {
      const res = await d1
        .prepare(sql)
        .bind(...sanitizeParams(params))
        .run();
      return {
        lastInsertRowid: Number(res.meta?.last_row_id ?? 0),
        changes: Number(res.meta?.changes ?? 0),
      };
    },
  };
}

export async function getMediaBucket(): Promise<R2Bucket | null> {
  if (process.env.NODE_ENV === "development" && process.env.NSE_LOCAL_SQLITE === "1") {
    return null;
  }
  try {
    const { env } = await getCloudflareContext({ async: true });
    const envMap = env as unknown as Record<string, unknown>;
    return (envMap.MEDIA_BUCKET as R2Bucket | undefined) ?? null;
  } catch (err) {
    if (process.env.NODE_ENV === "development") {
      return null;
    }
    throw err;
  }
}
