export type ProductDetails = {
  title?: string;
  description?: string;
  pricing?: { price: number; original: number };
  image?: string | null;
};

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" ? value as Record<string, unknown> : {};
}

function amount(value: unknown) {
  if (typeof value !== "number" && !(typeof value === "string" && /^\d+(?:\.\d+)?$/.test(value))) return;
  const n = Number(value);
  if (Number.isFinite(n) && n >= 0 && Number.isSafeInteger(Math.round(n * 100))) return Math.round(n * 100) / 100;
}

function photo(media: unknown[], version: unknown) {
  const images = media.map(record).filter(m => m.type === "image").sort((a, b) => Number(a.placement) - Number(b.placement));
  for (const item of images) {
    if (typeof item.url !== "string") continue;
    try {
      const url = new URL(item.url);
      if (url.origin !== "https://cdn.shopier.app" || url.username || url.password) continue;
      if (typeof version === "string" && !url.search) url.searchParams.set("v", version);
      return url.href;
    } catch { continue; }
  }
  return null;
}

export function readProductDetails(payload: unknown, ids: readonly string[]) {
  const rows = Array.isArray(payload) ? payload : record(payload).data;
  const details: Record<string, ProductDetails> = {};
  if (!Array.isArray(rows)) return details;
  for (const raw of rows) {
    const row = record(raw);
    const id = String(row.id);
    if (!ids.includes(id)) continue;
    const item: ProductDetails = {};
    if (typeof row.title === "string" && row.title.trim()) item.title = row.title.trim();
    if (typeof row.description === "string") {
      item.description = row.description.replace(/<[^>]+>/g, " ").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/\s+/g, " ").trim();
    }
    const p = record(row.priceData);
    const original = amount(p.price);
    const price = p.discount === true ? amount(p.discountedPrice) : original;
    if (p.currency === "TRY" && original !== undefined && price !== undefined && price <= original) item.pricing = { price, original };
    if (Array.isArray(row.media)) item.image = photo(row.media, row.dateUpdated);
    if (Object.keys(item).length) details[id] = item;
  }
  return details;
}
