import { products } from "@/lib/catalog";
import { stockReading } from "@/lib/stock";

async function readStock(id: string, token: string): Promise<ReturnType<typeof stockReading>> {
  try {
    const response = await fetch("https://api.shopier.com/v1/products/" + id, {
      headers: { Authorization: "Bearer " + token, Accept: "application/json" },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(4500),
    });
    if (response.status === 404) return { status: "sold-out", quantity: 0 };
    if (!response.ok) {
      console.warn("Shopier stock lookup", id, response.status);
      return { status: "unknown" };
    }
    const reading = stockReading(id, await response.json());
    if (reading.status === "unknown") console.warn("Shopier stock response has no matching inventory", id);
    return reading;
  } catch {
    console.warn("Shopier stock lookup did not return JSON", id);
    return { status: "unknown" };
  }
}

export async function GET(request: Request) {
  const token = process.env.SHOPIER_ACCESS_TOKEN;
  if (!token) return Response.json({ mode: "shopier-checkout" }, { headers: { "Cache-Control": "no-store" } });
  const entries = await Promise.all(products.map(async ({ id }) => [id, await readStock(id, token)] as const));
  const cacheable = entries.every(([, reading]) => reading.status !== "unknown") && !new URL(request.url).searchParams.has("checkout");
  return Response.json({
    mode: "live",
    items: Object.fromEntries(entries.map(([id, reading]) => [id, reading.status])),
    quantities: Object.fromEntries(entries.filter(([, reading]) => reading.quantity !== undefined).map(([id, reading]) => [id, reading.quantity])),
  }, { headers: { "Cache-Control": "no-store", "Vercel-CDN-Cache-Control": cacheable ? "public, s-maxage=10" : "no-store" } });
}
