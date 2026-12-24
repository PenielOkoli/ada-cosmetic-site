const test = require("node:test");
const assert = require("node:assert/strict");
const { reconcileStock } = require("../src/lib/stock.ts");
const { checkoutUrl, products } = require("../src/lib/catalog.ts");

const initial = { mode: "pending" };
function reply(checkedAt, items, quantities = {}) {
  return { mode: "live", checkedAt, items, quantities };
}

test("an outage or older browsing response cannot undo a confirmed sellout", () => {
  const sold = reconcileStock(initial, reply(200, { a: "sold-out" }, { a: 0 }));
  for (const next of [reply(300, { a: "unknown" }), reply(100, { a: "available" }, { a: 8 }), { mode: "shopier-checkout" }]) {
    const updated = reconcileStock(sold, next);
    assert.equal(updated.items.a, "sold-out");
    assert.equal(updated.quantities.a, 0);
  }
  const restock = reconcileStock(sold, reply(400, { a: "available" }, { a: 5 }));
  assert.equal(restock.quantities.a, 5);
  assert.equal(restock.items.a, "available");
});

test("partial replies retain each product's last confirmed quantity independently", () => {
  const first = reconcileStock(initial, reply(100, { a: "available", b: "available" }, { a: 4, b: 2 }));
  const second = reconcileStock(first, reply(300, { a: "unknown", b: "sold-out" }));
  const third = reconcileStock(second, reply(200, { a: "available", b: "available" }, { a: 1, b: 9 }));
  assert.deepEqual(third.quantities, { a: 1, b: 0 });
  assert.equal(reconcileStock(third, reply(400, { a: "available" })).quantities.a, undefined);
});

test("all catalog combinations resolve to the exact GARDIN products, in either order", () => {
  const ids = products.map(p => p.id);
  assert.equal(checkoutUrl([]), undefined);
  for (let mask = 1; mask < 2 ** ids.length; mask++) {
    const selected = ids.filter((_, i) => mask & (1 << i));
    const url = new URL(checkoutUrl(selected));
    assert.equal(url.origin, "https://www.shopier.com");
    assert.equal(checkoutUrl([...selected].reverse()), url.href);
    if (selected.length === 1) assert.equal(url.pathname, "/gardinbodycare/" + selected[0]);
    else {
      assert.equal(url.pathname, "/gardinbodycare");
      assert.deepEqual(Buffer.from(url.searchParams.get("products"), "base64").toString().split("_").sort(), selected.sort());
    }
  }
});
