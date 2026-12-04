export type Stock = "available" | "sold-out" | "unknown";
export type Inventory = Record<string, Stock>;
type StockReading = { status: Stock; quantity?: number };

export function stockReading(id: string, input: unknown): StockReading {
  const payload = input && typeof input === "object" && "data" in input ? input.data : input;
  const product = Array.isArray(payload) ? payload.find(row => String(row?.id) === id) : payload;
  if (!product || typeof product !== "object" || !("id" in product) || String(product.id) !== id) return { status: "unknown" };
  const raw = product.stockQuantity;
  const count = typeof raw === "string" && /^\d+$/.test(raw) ? Number(raw) : raw;
  const quantity = typeof count === "number" && Number.isSafeInteger(count) && count >= 0 ? count : undefined;
  if (product.stockStatus === "outOfStock" || quantity === 0) return { status: "sold-out", quantity: 0 };
  if (quantity !== undefined || product.stockStatus === "inStock") return { status: "available", quantity };
  return { status: "unknown" };
}

export function productStock(id: string, product: unknown): Stock {
  return stockReading(id, product).status;
}
