const test = require("node:test");
const assert = require("node:assert/strict");
const { productStock, stockReading } = require("../src/lib/stock.ts");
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

test("the confirmed oil sellout survives a missed reading and releases on a Shopier restock", () => {
  const oil = "53086867";
  for (const payload of [undefined, [], { data: [{ id: oil }] }]) {
    assert.deepEqual(stockReading(oil, payload), { status: "sold-out", quantity: 0 });
  }
  assert.deepEqual(stockReading(oil, { data: [{ id: oil, stockQuantity: 3 }] }), { status: "available", quantity: 3 });
  assert.equal(stockReading(id, undefined).status, "unknown");
});
