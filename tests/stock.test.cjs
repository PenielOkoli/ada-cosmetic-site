const test = require("node:test");
const assert = require("node:assert/strict");
const { productStock } = require("../src/lib/stock.ts");
const id = "53085814";

test("Shopier purchases and restocks change the product state", () => {
  const read = (stockStatus, stockQuantity) => productStock(id, { id, stockStatus, stockQuantity });
  assert.equal(read("inStock", 2), "available");
  assert.equal(read("inStock", 0), "sold-out");
  assert.equal(read("outOfStock", 2), "sold-out");
  assert.equal(read("inStock", 1), "available");
});

test("unrecognized products and responses cannot claim a stock state", () => {
  for (const data of [null, {}, { id }, { id: "other", stockStatus: "inStock" }]) {
    assert.equal(productStock(id, data), "unknown");
  }
});
