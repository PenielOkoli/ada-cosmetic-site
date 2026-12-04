const test = require("node:test");
const assert = require("node:assert/strict");
const { createHmac } = require("node:crypto");
const { authenticNotification } = require("../src/lib/shopier-notification.ts");

test("only the original body signed with the event's own token is accepted", () => {
  const body = Buffer.from('{"id":"test","stockQuantity":0}');
  const key = "test-product-signing-key";
  const hash = () => createHmac("sha256", key).update(body);
  for (const encoding of ["base64", "hex"]) {
    const signature = hash().digest(encoding);
    assert.equal(authenticNotification(body, signature, key), true);
    assert.equal(authenticNotification(body, signature, "test-order-key"), false);
    assert.equal(authenticNotification(Buffer.from("{}"), signature, key), false);
  }
  assert.equal(authenticNotification(body, "", key), false);
  assert.equal(authenticNotification(body, "abc", undefined), false);
});
