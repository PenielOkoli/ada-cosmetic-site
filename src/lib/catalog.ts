export const products = [
  { id: "53087027", name: "Baked Vanilla", kind: "Body Butter", size: "150 ml", price: 349, original: 499, photo: "baked-vanilla-body-care", details: "Unrefined shea, mango and kokum butters with notes of creamy vanilla, tonka bean and sweet caramel." },
  { id: "53085814", name: "Honey Milk", kind: "Body Butter", size: "150 ml", price: 349, original: 499, photo: "honey-milk-body-care", details: "A rich, vanilla-scented body butter with plant oils that leave dry skin feeling soft and silky." },
  { id: "53086867", name: "Baked Vanilla", kind: "Rejuvenating Body Oil", size: "150 ml", price: 255, original: 299, photo: "vanilla-oil-body-care", details: "A body oil with plant oils and fine golden shimmer for a luminous finish on skin." },
] as const;

export type Product = (typeof products)[number];
export const money = (value: number) => "₺" + value.toLocaleString("en-GB", { maximumFractionDigits: 2 });

const store = "https://www.shopier.com/gardincosmetics";
// Generated in Shopier for these exact combinations. Shopier owns the final basket.
const selectionLinks: Record<string, string> = {
  "53085814,53087027": "NTMwODcwMjdfNTMwODU4MTQ=",
  "53086867,53087027": "NTMwODcwMjdfNTMwODY4Njc=",
  "53085814,53086867": "NTMwODU4MTRfNTMwODY4Njc=",
  "53085814,53086867,53087027": "NTMwODcwMjdfNTMwODU4MTRfNTMwODY4Njc=",
};

export function checkoutUrl(ids: readonly string[]) {
  const items = products.filter(product => ids.includes(product.id));
  if (items.length === 1) return store + "/" + items[0].id;
  const selection = selectionLinks[items.map(product => product.id).sort().join(",")];
  return selection ? store + "?products=" + selection : undefined;
}
