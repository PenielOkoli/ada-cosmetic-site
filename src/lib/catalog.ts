export const products = [
  { id: "54443832", name: "Gardin’s Cocoa Butter", kind: "Hair & Body", size: "", freeShipping: true, price: 199, original: 199, lastKnownQuantity: 10, photo: "cocoa-shopier", details: "A rich cocoa butter for skin and hair that seals in moisture and leaves a subtle warm vanilla scent." },
  { id: "54443736", name: "Pure Shea Butter", kind: "Hair & Body", size: "", freeShipping: true, price: 150, original: 150, lastKnownQuantity: 10, photo: "shea-shopier", details: "Pure, unrefined and fragrance-free shea butter to soften dry skin and nourish hair." },
  { id: "53087027", name: "Baked Vanilla", kind: "Body Butter", size: "150 ml", freeShipping: false, price: 349, original: 499, lastKnownQuantity: 10, photo: "vanilla-shopier", details: "Unrefined shea, mango and kokum butters with notes of creamy vanilla, tonka bean and sweet caramel." },
  { id: "53086867", name: "Rejuvenating Vanilla", kind: "Body Oil", size: "150 ml", freeShipping: false, price: 255, original: 299, lastKnownQuantity: 2, photo: "oil-shopier", details: "A body oil with nourishing plant oils and fine golden shimmer for a luminous finish on skin." },
  { id: "53085814", name: "Honey Milk", kind: "Body Butter", size: "150 ml", freeShipping: false, price: 349, original: 499, lastKnownQuantity: 7, photo: "honey-shopier", details: "A rich, vanilla-scented body butter with plant oils that leave dry skin feeling soft and silky." },
] as const;

export type Product = (typeof products)[number];
export const money = (value: number) => "₺" + value.toLocaleString("en-GB", { maximumFractionDigits: 2 });
export const shopierStore = "https://www.shopier.com/gardinbodycare";

export function checkoutUrl(ids: readonly string[]) {
  const selected = products.filter(product => ids.includes(product.id)).map(product => product.id);
  if (!selected.length) return;
  if (selected.length === 1) return shopierStore + "/" + selected[0];
  const url = new URL(shopierStore);
  url.searchParams.set("products", btoa(selected.join("_")));
  return url.href;
}
