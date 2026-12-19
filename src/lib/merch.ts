import { getDb, toPlainArray } from "./db";

export interface MerchVariant {
  name: string;
  image: string;
}

export interface PublicMerchItem {
  id: number;
  slug: string;
  event_id: number;
  organizer_id: number;
  title: string;
  description: string;
  price_ngn: number;
  stock_total: number;
  stock_sold: number;
  remaining: number;
  sizes: string[];
  variants: MerchVariant[];
  images: string[];
  fulfillment_note: string;
  status: string;
  created_at: string;
  event_title?: string;
  event_slug?: string;
  event_date?: string;
  event_venue?: string;
  event_city?: string;
  organization_name?: string;
}

function parseStringArray(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map((x) => String(x).trim()).filter(Boolean);
  if (typeof raw !== "string") return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map((x) => String(x).trim()).filter(Boolean) : [];
  } catch {
    return [];
  }
}

function parseVariants(raw: unknown): MerchVariant[] {
  let list: unknown[] = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) list = parsed;
    } catch {
      list = [];
    }
  }

  return list
    .map((entry) => {
      if (!entry || typeof entry !== "object") return null;
      const obj = entry as Record<string, unknown>;
      const name = String(obj.name || "").trim();
      const image = String(obj.image || "").trim();
      if (!name || !image) return null;
      return { name, image };
    })
    .filter((v): v is MerchVariant => v !== null);
}

export function parseMerchRow(row: Record<string, unknown>): PublicMerchItem {
  const stockTotal = Number(row.stock_total ?? 0);
  const stockSold = Number(row.stock_sold ?? 0);
  const variants = parseVariants(row.variants_json);
  const parsedImages = parseStringArray(row.images_json);
  const images =
    parsedImages.length > 0
      ? parsedImages
      : Array.from(new Set(variants.map((v) => v.image)));

  return {
    id: Number(row.id),
    slug: String(row.slug || ""),
    event_id: Number(row.event_id),
    organizer_id: Number(row.organizer_id),
    title: String(row.title || ""),
    description: String(row.description || ""),
    price_ngn: Number(row.price_ngn ?? 0),
    stock_total: stockTotal,
    stock_sold: stockSold,
    remaining: Math.max(0, stockTotal - stockSold),
    sizes: parseStringArray(row.sizes_json),
    variants,
    images,
    fulfillment_note: String(row.fulfillment_note || ""),
    status: String(row.status || "published"),
    created_at: String(row.created_at || ""),
    event_title: row.event_title ? String(row.event_title) : undefined,
    event_slug: row.event_slug ? String(row.event_slug) : undefined,
    event_date: row.event_date ? String(row.event_date) : undefined,
    event_venue: row.event_venue ? String(row.event_venue) : undefined,
    event_city: row.event_city ? String(row.event_city) : undefined,
    organization_name: row.organization_name ? String(row.organization_name) : undefined,
  };
}

export async function getPublishedMerch(eventSlug?: string): Promise<PublicMerchItem[]> {
  const db = await getDb();
  const cleanSlug = String(eventSlug || "").trim();

  const rows = cleanSlug
    ? toPlainArray<Record<string, unknown>>(
        await db.all(
          `SELECT m.*, e.title as event_title, e.slug as event_slug, e.event_date, e.venue as event_venue, e.city as event_city,
                  COALESCE(NULLIF(u.organization_name, ''), u.name) as organization_name
           FROM merch_items m
           JOIN events e ON e.id = m.event_id
           JOIN users u ON u.id = m.organizer_id
           WHERE m.status = 'published' AND e.status = 'published' AND e.slug = ?
           ORDER BY e.featured DESC, m.created_at DESC`,
          cleanSlug
        )
      )
    : toPlainArray<Record<string, unknown>>(
        await db.all(
          `SELECT m.*, e.title as event_title, e.slug as event_slug, e.event_date, e.venue as event_venue, e.city as event_city,
                  COALESCE(NULLIF(u.organization_name, ''), u.name) as organization_name
           FROM merch_items m
           JOIN events e ON e.id = m.event_id
           JOIN users u ON u.id = m.organizer_id
           WHERE m.status = 'published' AND e.status = 'published'
           ORDER BY e.featured DESC, m.created_at DESC`
        )
      );

  return rows.map(parseMerchRow);
}

export async function getPublishedMerchEvents(): Promise<
  Array<{ id: number; slug: string; title: string; merch_count: number }>
> {
  const db = await getDb();
  const rows = toPlainArray<Record<string, unknown>>(
    await db.all(
      `SELECT e.id, e.slug, e.title, COUNT(m.id) as merch_count
       FROM merch_items m
       JOIN events e ON e.id = m.event_id
       WHERE m.status = 'published' AND e.status = 'published'
       GROUP BY e.id, e.slug, e.title
       ORDER BY e.featured DESC, e.event_date ASC`
    )
  );
  return rows.map((r) => ({
    id: Number(r.id),
    slug: String(r.slug),
    title: String(r.title),
    merch_count: Number(r.merch_count ?? 0),
  }));
}
