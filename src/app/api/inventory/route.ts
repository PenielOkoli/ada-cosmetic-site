import { products } from "@/lib/catalog";
import { productStock, type Stock } from "@/lib/stock";

async function readStock(id: string, token: string): Promise<Stock> {
  try {
    const response = await fetch("https://api.shopier.com/v1/products/" + id, {
      headers: { Authorization: "Bearer " + token, Accept: "application/json" },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(4500),
    });
    if (response.status === 404) return "sold-out";
    if (!response.ok) return "unknown";
    return productStock(id, await response.json());
  } catch {
    return "unknown";
  }
}

export async function GET() {
  const token = process.env.SHOPIER_ACCESS_TOKEN;
  if (!token) return Response.json({ mode: "shopier-checkout" }, { headers: { "Cache-Control": "no-store" } });
  const entries = await Promise.all(products.map(async ({ id }) => [id, await readStock(id, token)] as const));
  return Response.json({ mode: "live", items: Object.fromEntries(entries) }, {
    headers: {
      "Cache-Control": "no-store",
      "Vercel-CDN-Cache-Control": entries.some(([, stock]) => stock === "unknown") ? "no-store" : "public, s-maxage=10",
    },
  });
}
