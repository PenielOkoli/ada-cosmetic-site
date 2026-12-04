"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Inventory } from "./stock";

type Snapshot = { mode: "shopier-checkout" | "pending" } | { mode: "live"; items: Inventory; quantities: Record<string, number> };

export function useInventory() {
  const [snapshot, setSnapshot] = useState<Snapshot>({ mode: "pending" });
  const sequence = useRef(0);
  const refresh = useCallback(async (checkout = false) => {
    const request = ++sequence.current;
    let result: Snapshot;
    try {
      const response = await fetch(checkout ? "/api/inventory?checkout=1" : "/api/inventory", { cache: "no-store", signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error("Stock check failed");
      const data = await response.json();
      result = data.mode === "shopier-checkout" ? { mode: "shopier-checkout" } : { mode: "live", items: data.items ?? {}, quantities: data.quantities ?? {} };
    } catch {
      result = { mode: "live", items: {}, quantities: {} };
    }
    if (request === sequence.current) setSnapshot(result);
    return result;
  }, []);

  useEffect(() => {
    const update = () => { if (!document.hidden) void refresh(); };
    update();
    const timer = window.setInterval(update, 30000);
    document.addEventListener("visibilitychange", update);
    window.addEventListener("pageshow", update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("pageshow", update);
    };
  }, [refresh]);

  return { snapshot, refresh };
}

export function availability(snapshot: Snapshot, id: string) {
  if (snapshot.mode === "live") return snapshot.items[id] ?? "unknown";
  return snapshot.mode;
}

export function stockLimit(snapshot: Snapshot, id: string) {
  if (availability(snapshot, id) === "sold-out") return 0;
  return snapshot.mode === "live" ? snapshot.quantities[id] : undefined;
}
