export type Bag = Record<string, number>;

// Older bags contain bare product IDs, one unit each.
export function decodeBag(value: string, allowedIds: readonly string[]): Bag {
  const quantities: Bag = {};
  for (const entry of value.split(",")) {
    const parts = entry.split(":");
    const [id, amount = "1"] = parts;
    const quantity = Number(amount);
    if (parts.length <= 2 && allowedIds.includes(id) && /^\d+$/.test(amount) && Number.isSafeInteger(quantity) && quantity > 0) {
      quantities[id] = quantity;
    }
  }
  return quantities;
}

export function encodeBag(bag: Bag) {
  return Object.entries(bag).map(([id, quantity]) => id + ":" + quantity).join(",");
}
