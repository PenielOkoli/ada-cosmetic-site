import { readProductDetails } from "./product-details";
import { unstable_cache } from "next/cache";
import { products } from "./catalog";
import { stockReading } from "./stock";

export const inventoryTag = "gardin-shopier-inventory-v3";

function snapshot(payload?: unknown, issue?: "access-denied" | "rate-limited" | "unavailable") {
  const entries = products.map(({ id }) => [id, stockReading(id, payload)] as const);
  return {
    mode: "live" as const,
    checkedAt: Date.now(),
    details: readProductDetails(payload, products.map(p => p.id)),
    ...(issue ? { issue } : {}),
    items: Object.fromEntries(entries.map(([id, reading]) => [id, reading.status])),
    quantities: Object.fromEntries(entries.filter(([, reading]) => reading.quantity !== undefined).map(([id, reading]) => [id, reading.quantity])),
  };
}

let retryAfter = 0;
let lastFailure: ReturnType<typeof snapshot> | undefined;
let inFlight: Promise<ReturnType<typeof snapshot>> | undefined;

async function readCatalog() {
  try {
    const response = await fetch("https://api.shopier.com/v1/products?limit=50", {
      headers: { Authorization: "Bearer " + process.env.SHOPIER_ACCESS_TOKEN, Accept: "application/json" },
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(4500),
    });
    if (!response.ok) {
      const retry = response.headers.get("retry-after");
      const seconds = retry && /^\d+$/.test(retry) ? Number(retry) : 0;
      const date = retry && !seconds ? Date.parse(retry) : 0;
      retryAfter = Math.max(Date.now() + (seconds || 60) * 1000, date || 0);
      console.warn("Shopier catalog inventory HTTP", response.status);
      lastFailure = snapshot(undefined, response.status === 401 || response.status === 403 ? "access-denied" : response.status === 429 ? "rate-limited" : "unavailable");
      return lastFailure;
    }
    return snapshot(await response.json());
  } catch {
    retryAfter = Date.now() + 60000;
    console.warn("Shopier catalog inventory unavailable");
    lastFailure = snapshot(undefined, "unavailable");
    return lastFailure;
  }
}

function sharedRead() {
  if (lastFailure && Date.now() < retryAfter) return Promise.resolve(lastFailure);
  inFlight ??= readCatalog().finally(() => { inFlight = undefined; });
  return inFlight;
}

// Browsing uses a shared snapshot. A signed notification expires it immediately.
// The separate short checkout window is shared across buyers and never uses the browsing TTL.
const browsing = unstable_cache(sharedRead, ["gardin-catalog-browsing-v4"], { tags: [inventoryTag], revalidate: 300 });
const checkout = unstable_cache(async (windowStart: number) => {
  // Include the time window in the cache key to give payment checks a hard freshness bound.
  void windowStart;
  return sharedRead();
}, ["gardin-catalog-checkout-v4"], { tags: [inventoryTag], revalidate: 10 });

export async function inventory(atCheckout: boolean) {
  if (!process.env.SHOPIER_ACCESS_TOKEN) return { mode: "shopier-checkout" as const };
  return atCheckout ? checkout(Math.floor(Date.now() / 10000)) : browsing();
}
