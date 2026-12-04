import { createHmac, timingSafeEqual } from "node:crypto";

export function authenticNotification(body: Uint8Array, signature: string | null, token: string | undefined) {
  if (!signature || !token) return false;
  const expected = createHmac("sha256", token).update(body).digest();
  const received = /^[\da-f]{64}$/i.test(signature) ? Buffer.from(signature, "hex") :
    /^[A-Za-z0-9+/]{43}=$/.test(signature) ? Buffer.from(signature, "base64") : undefined;
  return received !== undefined && received.length === expected.length && timingSafeEqual(received, expected);
}
