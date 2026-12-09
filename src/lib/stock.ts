import type { ProductDetails } from "./product-details";

export type Stock = "available" | "sold-out" | "unknown";
export type Inventory = Record<string, Stock>;
type StockReading = { status: Stock; quantity?: number };

// Merchant-confirmed on 9 December 2026. A known Shopier reading takes precedence.
export function fallbackStock(id: string): StockReading {
  return id === "53086867" ? { status: "sold-out", quantity: 0 } : { status: "unknown" };
}

export function stockReading(id: string, input: unknown): StockReading {
  const payload = input && typeof input === "object" && "data" in input ? input.data : input;
  const product = Array.isArray(payload) ? payload.find(row => String(row?.id) === id) : payload;
  if (!product || typeof product !== "object" || !("id" in product) || String(product.id) !== id) return fallbackStock(id);
  const raw = product.stockQuantity;
  const count = typeof raw === "string" && /^\d+$/.test(raw) ? Number(raw) : raw;
  const quantity = typeof count === "number" && Number.isSafeInteger(count) && count >= 0 ? count : undefined;
  if (product.stockStatus === "outOfStock" || quantity === 0) return { status: "sold-out", quantity: 0 };
  if (quantity !== undefined || product.stockStatus === "inStock") return { status: "available", quantity };
  return fallbackStock(id);
}

export function productStock(id: string, product: unknown): Stock {
  return stockReading(id, product).status;
}

export type StockReply =
  | { mode: "pending" | "shopier-checkout" }
  | { mode: "live"; items: Inventory; quantities: Record<string, number>; checkedAt?: number; details?: Record<string, ProductDetails> };

export type StockSnapshot = StockReply & { observedAt?: Record<string, number>; detailsAt?: Record<string, number> };

// Track observation times per product because an upstream response can be partial.
export function reconcileStock(previous: StockSnapshot, incoming: StockReply): StockSnapshot {
  if (incoming.mode !== "live") return previous.mode === "live" ? previous : incoming;
  const existing = previous.mode === "live" ? previous : undefined;
  const items = { ...existing?.items };
  const quantities = { ...existing?.quantities };
  const observedAt = { ...previous.observedAt };
  const timestamp = incoming.checkedAt ?? 0;
  for (const [id, status] of Object.entries(incoming.items)) {
    if ((status !== "available" && status !== "sold-out") || timestamp < (observedAt[id] ?? 0)) continue;
    items[id] = status;
    observedAt[id] = timestamp;
    if (status === "sold-out") quantities[id] = 0;
    else if (Number.isSafeInteger(incoming.quantities[id]) && incoming.quantities[id] >= 0) quantities[id] = incoming.quantities[id];
    else delete quantities[id];
  }
  const details = { ...existing?.details };
  const detailsAt = { ...previous.detailsAt };
  for (const [id, update] of Object.entries(incoming.details ?? {})) {
    if (timestamp < (detailsAt[id] ?? 0)) continue;
    details[id] = { ...details[id], ...update };
    detailsAt[id] = timestamp;
  }
  return { mode: "live", items, quantities, observedAt, details, detailsAt };
}
