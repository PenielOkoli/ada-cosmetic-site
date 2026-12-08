const test = require("node:test");
const assert = require("node:assert/strict");
const { readProductDetails } = require("../src/lib/product-details.ts");
const { reconcileStock } = require("../src/lib/stock.ts");

test("Shopier price, sale removal, primary image and listing text sync for the launch SKUs", () => {
  const row = { id: 7, title: "Honey Milk", description: "<p>Body butter</p>", priceData: { currency: "TRY", price: "499.50", discount: true, discountedPrice: "345.10" }, media: [
    { type: "image", url: "https://cdn.shopier.app/second.jpg", placement: 2 },
    { type: "image", url: "https://cdn.shopier.app/first.jpg", placement: 1 }
  ] };
  const details = readProductDetails({data:[row, {...row,id:8}]}, ["7"]);
  assert.deepEqual(details, {7:{title:"Honey Milk",description:"Body butter", pricing:{price:345.1,original:499.5},image:"https://cdn.shopier.app/first.jpg"}});
  row.priceData.discount = false;
  row.media[0].url = row.media[1].url = "https://example.com/image.jpg";
  const next = readProductDetails([row], ["7"]);
  assert.deepEqual(next[7].pricing, {price:499.5,original:499.5});
  assert.equal(next[7].image, null);
  const update = (details, checkedAt) => ({mode:"live",items:{},quantities:{},details,checkedAt});
  const fresh = reconcileStock({mode:"pending"}, update(next, 30));
  assert.deepEqual(reconcileStock(fresh, update(details, 20)).details, next);
  assert.deepEqual(reconcileStock(fresh, update({}, 40)).details, next);
  row.priceData.currency = "USD";
  assert.equal(readProductDetails([row], ["7"])[7].pricing, undefined);
});
