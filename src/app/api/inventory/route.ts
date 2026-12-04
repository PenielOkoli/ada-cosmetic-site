import { inventory } from "@/lib/shopier-inventory";

export async function GET(request: Request) {
  const atCheckout = new URL(request.url).searchParams.has("checkout");
  return Response.json(await inventory(atCheckout), { headers: { "Cache-Control": "no-store" } });
}
