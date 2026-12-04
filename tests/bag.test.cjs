const test = require("node:test");
const assert = require("node:assert/strict");
const { decodeBag, encodeBag } = require("../src/lib/bag.ts");
const { stockReading } = require("../src/lib/stock.ts");
test("restores legacy bags and persists mixed quantities", () => {
  const ids = ["a", "b"];
  assert.deepEqual(decodeBag("a,b,a", ids), { a: 1, b: 1 });
  assert.deepEqual(decodeBag(encodeBag({ a: 2, b: 3 }), ids), { a: 2, b: 3 });
  assert.deepEqual(decodeBag("a:0,b:1.5,other:2,a:9007199254740992", ids), {});
});
test("inventory reads scoped numeric quantities, zero and missing values", () => {
  assert.deepEqual(stockReading("a", { data: [{id:"a", stockQuantity:"10"}] }), {status:"available",quantity:10});
  assert.deepEqual(stockReading("a", {id:"a",stockQuantity:"0"}), {status:"sold-out",quantity:0});
  assert.deepEqual(stockReading("a", {id:"b",stockQuantity:10}), {status:"unknown"});
});
