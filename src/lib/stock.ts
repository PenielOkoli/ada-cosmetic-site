export type Stock = "available" | "sold-out" | "unknown";
export type Inventory = Record<string, Stock>;

export function productStock(id: string, product: unknown): Stock {
  if (typeof product !== "object" || product === null || !("id" in product) || String(product.id) !== id) return "unknown";
  const status = "stockStatus" in product ? product.stockStatus : undefined;
  const quantity = "stockQuantity" in product ? product.stockQuantity : undefined;
  if (status === "outOfStock" || quantity === 0) return "sold-out";
  if (status === "inStock") return "available";
  return "unknown";
}
