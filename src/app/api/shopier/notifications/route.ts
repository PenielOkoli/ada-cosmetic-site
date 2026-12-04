import { revalidateTag } from "next/cache";
import { inventoryTag } from "@/lib/shopier-inventory";
import { authenticNotification } from "@/lib/shopier-notification";

export async function POST(request: Request) {
  const event = request.headers.get("Shopier-Event");
  const token = event === "product.updated" ? process.env.SHOPIER_PRODUCT_WEBHOOK_TOKEN :
    event === "order.created" ? process.env.SHOPIER_ORDER_WEBHOOK_TOKEN : undefined;
  const signature = request.headers.get("Shopier-Signature");
  if (!token || !signature) return new Response(null, { status: 401 });
  if (Number(request.headers.get("content-length")) > 262144) return new Response(null, { status: 413 });
  const body = new Uint8Array(await request.arrayBuffer());
  if (body.length > 262144) return new Response(null, { status: 413 });
  if (!authenticNotification(body, signature, token)) return new Response(null, { status: 401 });

  // Invalidate only. Duplicated or late deliveries cannot overwrite newer stock.
  revalidateTag(inventoryTag, { expire: 0 });
  return new Response(null, { status: 200 });
}
