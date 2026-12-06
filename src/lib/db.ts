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
    seedDatabaseIfEmpty(globalThis.__nseDb);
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
      payment_channel TEXT NOT NULL DEFAULT 'paystack_sandbox',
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

function futureIso(daysFromNow: number, hour: number, minute = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function seedDatabaseIfEmpty(db: DatabaseSync) {
  const userCountRow = db.prepare("SELECT COUNT(*) as count FROM users").get() as { count: number };
  if (userCountRow && userCountRow.count > 0) return;

  const passwordHash = bcrypt.hashSync("nostress123", 10);

  const insertUser = db.prepare(`
    INSERT INTO users (name, email, password_hash, role, phone, organization_name, verified, paystack_subaccount_code, bank_name, account_number)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const adminRes = insertUser.run(
    "Chidi Nwosu",
    "admin@nostress.ng",
    passwordHash,
    "admin",
    "+234 809 111 2233",
    "No Stress Entertainment HQ",
    1,
    "ACCT_nse_hq_001",
    "GTBank",
    "0124893310"
  );
  const adminId = Number(adminRes.lastInsertRowid);

  const orgRes = insertUser.run(
    "Tunde Balogun",
    "organizer@nostress.ng",
    passwordHash,
    "organizer",
    "+234 803 441 9021",
    "PulseLagos Live Productions",
    1,
    "ACCT_pulselagos_882",
    "Access Bank",
    "0094827165"
  );
  const orgId = Number(orgRes.lastInsertRowid);

  const org2Res = insertUser.run(
    "Amara Eze",
    "amara@velvetnights.ng",
    passwordHash,
    "organizer",
    "+234 812 773 5510",
    "Velvet Nights Collective",
    1,
    "ACCT_velvet_409",
    "Zenith Bank",
    "2091847362"
  );
  const org2Id = Number(org2Res.lastInsertRowid);

  const visitorRes = insertUser.run(
    "Adaeze Okafor",
    "ada@nostress.ng",
    passwordHash,
    "user",
    "+234 818 552 0912",
    "",
    1,
    "",
    "",
    ""
  );
  const visitorId = Number(visitorRes.lastInsertRowid);

  const insertEvent = db.prepare(`
    INSERT INTO events (slug, organizer_id, title, tagline, description, vibe, city, venue, address, event_date, doors_open, cover_image, featured, status, highlights_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertTier = db.prepare(`
    INSERT INTO ticket_tiers (event_id, name, description, price_ngn, quantity_total, quantity_sold, perks_json)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const eventsSeed = [
    {
      slug: "vickijazz-live-2",
      organizerId: adminId,
      title: "Vickijazz Live 2.0",
      tagline: "Packaged by No Stress Ent. × Inimex Ent. — Live concert experience in Bayelsa.",
      description:
        "No Stress Entertainment and Inimex Entertainment present Vickijazz Live 2.0 on December 23, 2026 in Bayelsa. Experience a high-energy live performance, full live band, surprise guest appearances, and zero-queue QR gate entry. For sponsorship & inquiries: +234 803 083 4373.",
      vibe: "Live Music",
      city: "Bayelsa",
      venue: "Bayelsa (Venue TBA)",
      address: "Yenagoa, Bayelsa State — Sponsorship & Inquiries: +234 803 083 4373",
      eventDate: "2026-12-23T18:00:00.000Z",
      doorsOpen: "6:00 PM",
      coverImage: "/images/event-vickijazz-live-2.jpg",
      featured: 1,
      status: "published",
      highlights: [
        "Headliner: Vickijazz Live 2.0",
        "Packaged by No Stress Ent. & Inimex Ent.",
        "Live Band & Surprise Guest Performances",
        "Instant QR Express Gate Entry",
      ],
      tiers: [
        {
          name: "Free General Entry",
          description: "Complimentary concert admission — register for your instant QR gate pass.",
          price: 0,
          total: 1000,
          sold: 0,
          perks: ["Free Concert Entry", "Fast-Track QR Pass"],
        },
      ],
    },
    {
      slug: "blue-wave-festival-lagos",
      organizerId: orgId,
      title: "Blue Wave Festival 2026",
      tagline: "Lagos' biggest flagship Afrobeats & Live Stage takeover — zero queues, pure energy.",
      description:
        "No Stress Entertainment presents our crown jewel of the season. Expect three world-class stages, surprise headliners, custom blue-beam stadium production, curated street-food alleys, and lightning-fast QR gate entry. Arrive stressed, leave floating.",
      vibe: "Live Music",
      city: "Lagos",
      venue: "Eko Energy City Arena",
      address: "Ahmadu Bello Way, Victoria Island, Lagos",
      eventDate: futureIso(25, 19, 0),
      doorsOpen: "6:00 PM",
      coverImage: "/images/hero-concert.jpg",
      featured: 0,
      status: "published",
      highlights: [
        "12+ Top Afrobeats & Alté Artists",
        "Instant QR Fast-Track Entry Gates",
        "Curated Lagos Food & Cocktail Village",
        "Dedicated VIP Elevated Viewing Deck",
      ],
      tiers: [
        {
          name: "General Wave",
          description: "Full festival arena access with standing room near the main stage.",
          price: 15000,
          total: 500,
          sold: 312,
          perks: ["Main & Side Stage Access", "Fast-Track QR Entry", "Digital Festival Map"],
        },
        {
          name: "Blue Circle VIP",
          description: "Front-of-stage pit access, dedicated express bars, and lounge seating.",
          price: 45000,
          total: 150,
          sold: 98,
          perks: ["VIP Elevated Deck", "2 Complimentary Cocktails", "Dedicated VIP Restrooms", "Express Lane"],
        },
        {
          name: "No Stress Table (6 Guests)",
          description: "Private bottle-service table with personal concierge and 6 VIP passes.",
          price: 350000,
          total: 20,
          sold: 11,
          perks: ["6 VIP Wristbands", "2 Premium Bottles + Mixers", "Personal Table Host", "Valet Parking"],
        },
      ],
    },
    {
      slug: "skyline-amapiano-rooftop",
      organizerId: orgId,
      title: "Skyline Amapiano & Afrobeats Rooftop",
      tagline: "High above the Lagos lagoon — non-stop log drums, crisp breeze, and midnight drops.",
      description:
        "Step into our signature black-and-blue rooftop experience overlooking Victoria Island. Top selectors spin Amapiano, Afrobeats, and Afro-House all night while you enjoy handcrafted cocktails and panoramic city lights.",
      vibe: "Turn Up",
      city: "Lagos",
      venue: "Civic Towers Skydeck",
      address: "Ozumba Mbadiwe Ave, Victoria Island, Lagos",
      eventDate: futureIso(6, 21, 0),
      doorsOpen: "8:30 PM",
      coverImage: "/images/event-turnup.jpg",
      featured: 1,
      status: "published",
      highlights: [
        "360° Victoria Island Skyline Views",
        "4 Guest Amapiano & Afrobeats DJs",
        "Live Percussionist & Hypeman",
        "Zero-Queue Cashless Bar",
      ],
      tiers: [
        {
          name: "Rooftop Entry",
          description: "Standard access to the skydeck dancefloor and open bars.",
          price: 12000,
          total: 250,
          sold: 174,
          perks: ["Skydeck Access", "Welcome Shot before 10 PM"],
        },
        {
          name: "DJ Booth Backstage",
          description: "Exclusive access right behind the decks with priority bar service.",
          price: 35000,
          total: 60,
          sold: 41,
          perks: ["Behind-the-Decks Access", "Priority Bar", "Photo Booth Keepsake"],
        },
        {
          name: "Skyline Cabana (5 Guests)",
          description: "Reserved lounge sofa with bottle package and dedicated server.",
          price: 220000,
          total: 12,
          sold: 7,
          perks: ["5 Backstage Passes", "1 Premium Bottle + Platter", "Reserved Lagoon View"],
        },
      ],
    },
    {
      slug: "no-stress-standup-unfiltered",
      organizerId: org2Id,
      title: "No Stress Stand-Up: Unfiltered Lagos",
      tagline: "Sharp wit, zero dull moments — Nigeria's finest comedians under one spotlight.",
      description:
        "Unwind after a long week with two hours of gut-busting stand-up comedy, live acoustic interludes, and effortless hospitality. Intimate tiered seating ensures every seat feels front row.",
      vibe: "Comedy",
      city: "Lagos",
      venue: "Terra Kulture Arena",
      address: "Plot 1376 Tiamiyu Savage St, Victoria Island, Lagos",
      eventDate: futureIso(10, 19, 30),
      doorsOpen: "6:30 PM",
      coverImage: "/images/event-comedy.jpg",
      featured: 0,
      status: "published",
      highlights: [
        "6 Headline Stand-Up Comics",
        "Intimate Acoustic Theater Acoustics",
        "Small-Chops & Signature Drinks Bar",
        "Meet & Greet Photo Lounge",
      ],
      tiers: [
        {
          name: "Standard Theater Seat",
          description: "Reserved comfortable theater seating with clear stage sightlines.",
          price: 10000,
          total: 200,
          sold: 129,
          perks: ["Reserved Seat", "Show Program"],
        },
        {
          name: "Front Row Laugh Pass",
          description: "First three rows plus complimentary refreshment voucher.",
          price: 25000,
          total: 50,
          sold: 33,
          perks: ["Rows A–C Seating", "Complimentary Drink & Small Chops", "Comic Meet & Greet"],
        },
      ],
    },
    {
      slug: "midnight-tide-acoustic-cabana",
      organizerId: org2Id,
      title: "Midnight Tide: Acoustic & Soul Cabana",
      tagline: "Ocean breeze, white cabanas, live unplugged guitar, and unhurried conversation.",
      description:
        "Designed for nights when you want rhythm without the rush. Sink into crisp white beachfront cabanas illuminated by sapphire lighting as soulful vocalists and acoustic guitarists soundtrack the Atlantic breeze.",
      vibe: "Chill",
      city: "Lagos",
      venue: "Landmark Beachfront Cove",
      address: "Water Corporation Drive, Oniru, Lagos",
      eventDate: futureIso(13, 17, 30),
      doorsOpen: "5:00 PM",
      coverImage: "/images/event-chill.jpg",
      featured: 0,
      status: "published",
      highlights: [
        "Live Unplugged Soul & Alté Sets",
        "Oceanfront White Cabana Lounges",
        "Artisanal Grill & Mocktail Bar",
        "Sunset-to-Starlight Curated Vibe",
      ],
      tiers: [
        {
          name: "Beach Lounge Pass",
          description: "Open access to beachfront beanbags, bonfire decks, and acoustic stage.",
          price: 8500,
          total: 180,
          sold: 112,
          perks: ["Beachfront Entry", "Welcome Chilled Chapman"],
        },
        {
          name: "White Cabana Duo (2 Guests)",
          description: "Private draped cabana for two with seafood platter and wine.",
          price: 42000,
          total: 30,
          sold: 19,
          perks: ["Private White Cabana", "Grill Platter for 2", "2 Glasses of Wine or Mocktails"],
        },
      ],
    },
    {
      slug: "afro-brass-electric-sessions",
      organizerId: orgId,
      title: "Afro-Brass Electric: Live Band Sessions",
      tagline: "10-piece horns, talking drums, and hypnotic grooves played 100% live.",
      description:
        "Feel the pulse of Lagos live instrumentation at its peak. Our resident 10-piece Afro-Brass orchestra blends classic Afrobeat horn riffs with modern funk, jazz solos, and high-voltage crowd sing-alongs.",
      vibe: "Live Music",
      city: "Lagos",
      venue: "Eko Loft Live House",
      address: "Isaac John Street, GRA Ikeja, Lagos",
      eventDate: futureIso(15, 20, 0),
      doorsOpen: "7:00 PM",
      coverImage: "/images/event-live-music.jpg",
      featured: 0,
      status: "published",
      highlights: [
        "10-Piece Live Horn & Percussion Band",
        "Surprise Guest Vocalists",
        "Audiophile Sound System",
        "Late-Night Vinyl DJ Afterparty",
      ],
      tiers: [
        {
          name: "Standing Floor",
          description: "Right in front of the brass section where the groove hits hardest.",
          price: 9000,
          total: 220,
          sold: 141,
          perks: ["Main Floor Entry", "Afterparty Included"],
        },
        {
          name: "Mezzanine Balcony VIP",
          description: "Seated balcony views with dedicated table drink service.",
          price: 22000,
          total: 70,
          sold: 46,
          perks: ["Balcony Seated View", "Table Drink Service", "Priority Entry"],
        },
      ],
    },
    {
      slug: "black-and-white-culture-gala",
      organizerId: org2Id,
      title: "The Black & White Culture Gala",
      tagline: "Lagos' premier monochrome evening of orchestral strings, couture, and fine dining.",
      description:
        "Dress in sharp black and crisp white for an unforgettable evening celebrating African art, film, and contemporary sound. Features a live chamber ensemble, red-carpet editorial portraits, and a three-course gala dinner.",
      vibe: "VIP",
      city: "Lagos",
      venue: "Federal Palace Grand Ballroom",
      address: "6-8 Ahmadu Bello Way, Victoria Island, Lagos",
      eventDate: futureIso(24, 19, 0),
      doorsOpen: "6:00 PM",
      coverImage: "/images/event-vip-gala.jpg",
      featured: 1,
      status: "published",
      highlights: [
        "Strict Black & White Editorial Dress Code",
        "Live Chamber Orchestra & Soul Headliner",
        "Three-Course Fine Dining & Champagne Reception",
        "Editorial Studio Red-Carpet Portraits",
      ],
      tiers: [
        {
          name: "Black-Tie Single",
          description: "Individual gala entry including champagne reception and dinner.",
          price: 50000,
          total: 160,
          sold: 88,
          perks: ["Champagne Reception", "3-Course Dinner", "Red Carpet Portrait"],
        },
        {
          name: "Patron Table (8 Guests)",
          description: "Premier front-row gala table with vintage champagne and brand recognition.",
          price: 600000,
          total: 15,
          sold: 6,
          perks: ["8 Black-Tie Seats", "3 Vintage Champagne Bottles", "Chauffeur Drop-Off Access"],
        },
      ],
    },
  ];

  const createdEventIds: number[] = [];
  const createdTierIds: number[][] = [];

  for (const ev of eventsSeed) {
    const res = insertEvent.run(
      ev.slug,
      ev.organizerId,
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
      ev.featured,
      ev.status,
      JSON.stringify(ev.highlights)
    );
    const eventId = Number(res.lastInsertRowid);
    createdEventIds.push(eventId);

    const tierIds: number[] = [];
    for (const t of ev.tiers) {
      const tRes = insertTier.run(
        eventId,
        t.name,
        t.description,
        t.price,
        t.total,
        t.sold,
        JSON.stringify(t.perks)
      );
      tierIds.push(Number(tRes.lastInsertRowid));
    }
    createdTierIds.push(tierIds);
  }

  // Seed paid orders & scannable QR tickets for Demo Visitor (Adaeze) + other guests
  const insertOrder = db.prepare(`
    INSERT INTO orders (reference, user_id, buyer_name, buyer_email, buyer_phone, event_id, tier_id, quantity, unit_price_ngn, service_fee_ngn, total_ngn, currency, payment_status, payment_channel, paystack_access_code, paid_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'NGN', 'paid', ?, ?, datetime('now', ?))
  `);

  const insertTicket = db.prepare(`
    INSERT INTO tickets (ticket_code, order_id, event_id, tier_id, user_id, holder_name, holder_email, checked_in, checked_in_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const ord1 = insertOrder.run(
    "NSE-PS-DEMO-881A",
    visitorId,
    "Adaeze Okafor",
    "ada@nostress.ng",
    "+234 818 552 0912",
    createdEventIds[1],
    createdTierIds[1][1], // Blue Circle VIP
    1,
    45000,
    2250,
    47250,
    "card",
    "acc_demo_881a",
    "-2 days"
  );
  insertTicket.run(
    "NSE-WAVE-94K2",
    Number(ord1.lastInsertRowid),
    createdEventIds[1],
    createdTierIds[1][1],
    visitorId,
    "Adaeze Okafor",
    "ada@nostress.ng",
    0,
    null
  );

  const ord2 = insertOrder.run(
    "NSE-PS-DEMO-742B",
    visitorId,
    "Adaeze Okafor",
    "ada@nostress.ng",
    "+234 818 552 0912",
    createdEventIds[2],
    createdTierIds[2][0], // Rooftop Entry
    2,
    12000,
    1200,
    25200,
    "bank_transfer",
    "acc_demo_742b",
    "-1 days"
  );
  insertTicket.run(
    "NSE-SKYL-31M8",
    Number(ord2.lastInsertRowid),
    createdEventIds[2],
    createdTierIds[2][0],
    visitorId,
    "Adaeze Okafor",
    "ada@nostress.ng",
    0,
    null
  );
  insertTicket.run(
    "NSE-SKYL-55P4",
    Number(ord2.lastInsertRowid),
    createdEventIds[2],
    createdTierIds[2][0],
    visitorId,
    "Adaeze Okafor (Guest +1)",
    "ada@nostress.ng",
    1,
    new Date(Date.now() - 3600 * 1000 * 5).toISOString()
  );

  const ord3 = insertOrder.run(
    "NSE-PS-DEMO-905C",
    null,
    "Femi Adeyemi",
    "femi.adeyemi@gmail.com",
    "+234 805 229 8811",
    createdEventIds[6],
    createdTierIds[6][0],
    2,
    50000,
    5000,
    105000,
    "ussd",
    "acc_demo_905c",
    "-6 hours"
  );
  insertTicket.run(
    "NSE-GALA-77Q1",
    Number(ord3.lastInsertRowid),
    createdEventIds[6],
    createdTierIds[6][0],
    null,
    "Femi Adeyemi",
    "femi.adeyemi@gmail.com",
    0,
    null
  );

  // Saved events for Adaeze
  db.prepare("INSERT INTO saved_events (user_id, event_id) VALUES (?, ?)").run(
    visitorId,
    createdEventIds[0]
  );
  db.prepare("INSERT INTO saved_events (user_id, event_id) VALUES (?, ?)").run(
    visitorId,
    createdEventIds[4]
  );

  // Seed organizer payout
  db.prepare(`
    INSERT INTO payouts (organizer_id, amount_ngn, bank_name, account_number, reference, status, created_at)
    VALUES (?, ?, ?, ?, ?, 'paid', datetime('now', '-3 days'))
  `).run(orgId, 485000, "Access Bank", "0094827165", "NSE-PAYOUT-99210");

  // Seed Paystack webhooks log
  const insertWebhook = db.prepare(`
    INSERT INTO paystack_webhooks (event_type, reference, payload_json, verified, processed, received_at)
    VALUES (?, ?, ?, 1, 1, datetime('now', ?))
  `);
  insertWebhook.run(
    "charge.success",
    "NSE-PS-DEMO-881A",
    JSON.stringify({ event: "charge.success", data: { reference: "NSE-PS-DEMO-881A", amount: 4725000, currency: "NGN", channel: "card" } }),
    "-2 days"
  );
  insertWebhook.run(
    "charge.success",
    "NSE-PS-DEMO-742B",
    JSON.stringify({ event: "charge.success", data: { reference: "NSE-PS-DEMO-742B", amount: 2520000, currency: "NGN", channel: "bank_transfer" } }),
    "-1 days"
  );
  insertWebhook.run(
    "charge.success",
    "NSE-PS-DEMO-905C",
    JSON.stringify({ event: "charge.success", data: { reference: "NSE-PS-DEMO-905C", amount: 10500000, currency: "NGN", channel: "ussd" } }),
    "-6 hours"
  );

  // Seed Newsletter subscribers & initial campaign
  const insertSub = db.prepare(`
    INSERT INTO newsletter_subscribers (email, name, favorite_vibe, status)
    VALUES (?, ?, ?, 'active')
  `);
  insertSub.run("ada@nostress.ng", "Adaeze Okafor", "Live Music");
  insertSub.run("kemi.b@lagoscreative.ng", "Kemi Balogun", "Turn Up");
  insertSub.run("david.o@abujaevents.ng", "David Okonkwo", "VIP");
  insertSub.run("zainab.musa@studio.ng", "Zainab Musa", "Chill");
  insertSub.run("segun.laughs@gmail.com", "Segun Ajayi", "Comedy");

  db.prepare(`
    INSERT INTO newsletter_campaigns (subject, preview_text, body_html, target_vibe, recipient_count, sent_by, sent_at)
    VALUES (?, ?, ?, ?, ?, ?, datetime('now', '-4 days'))
  `).run(
    "Early-Bird Drops: Blue Wave Festival 2026 is Officially Live",
    "Lock in your General Wave or VIP pass before prices step up this Friday.",
    "<p>Lagos, it is officially time. Blue Wave Festival 2026 doors open soon at Eko Energy City Arena with zero gate queues and instant QR passes.</p><p>Tap into No Stress Entertainment to claim your tier in under 15 seconds via Paystack.</p>",
    "All Vibes",
    5,
    adminId
  );

  // Seed Contact Messages
  const insertContact = db.prepare(`
    INSERT INTO contact_messages (name, email, phone, channel, subject, message, status, admin_note, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now', ?))
  `);
  insertContact.run(
    "Damilola Salami",
    "dami@salamievents.ng",
    "+234 809 554 1102",
    "partnership",
    "VIP Table Booking for 12 Guests at Blue Wave Festival",
    "Hi No Stress team! We're flying in from London for Detty December and want to reserve two adjacent VVIP tables with custom champagne service. Can someone reach out on WhatsApp?",
    "unread",
    "",
    "-3 hours"
  );
  insertContact.run(
    "Ibrahim Yusuf",
    "ibrahim.y@abujalife.ng",
    "+234 803 771 2004",
    "web_form",
    "Organizer Onboarding for Abuja Jazz Picnic",
    "We host a 600-guest outdoor jazz picnic in Maitama and love your Paystack automation. How quickly can we verify our organizer account and publish tickets?",
    "resolved",
    "Sent organizer onboarding guide & verified Paystack subaccount details.",
    "-1 days"
  );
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
