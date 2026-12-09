"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fallbackStock, reconcileStock, type StockReply, type StockSnapshot } from "./stock";

export function useInventory() {
  const [snapshot, setSnapshot] = useState<StockSnapshot>({ mode: "pending" });
  const latest = useRef<StockSnapshot>(snapshot);
  const refresh = useCallback(async (checkout = false) => {
    let result: StockReply;
    try {
      const response = await fetch(checkout ? "/api/inventory?checkout=1" : "/api/inventory", { cache: "no-store", signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error("Stock check failed");
      const data = await response.json();
      result = data.mode === "shopier-checkout" ? { mode: "shopier-checkout" } : { mode: "live", items: data.items ?? {}, quantities: data.quantities ?? {}, checkedAt: data.checkedAt, details: data.details };
    } catch {
      result = { mode: "live", items: {}, quantities: {} };
    }
    latest.current = reconcileStock(latest.current, result);
    setSnapshot(latest.current);
    return latest.current;
  }, []);

  const lastVisitCheck = useRef(0);
  const checkOnVisit = useCallback(() => {
    const now = Date.now();
    if (document.hidden || now - lastVisitCheck.current < 10000) return;
    lastVisitCheck.current = now;
    void refresh();
  }, [refresh]);

  useEffect(() => {
    checkOnVisit();
    document.addEventListener("visibilitychange", checkOnVisit);
    window.addEventListener("pageshow", checkOnVisit);
    return () => {
      document.removeEventListener("visibilitychange", checkOnVisit);
      window.removeEventListener("pageshow", checkOnVisit);
    };
  }, [checkOnVisit]);

  return { snapshot, refresh, checkOnVisit };
}

export function availability(snapshot: StockSnapshot, id: string) {
  const status = snapshot.mode === "live" ? snapshot.items[id] : undefined;
  if (status === "available" || status === "sold-out") return status;
  if (fallbackStock(id).status === "sold-out") return "sold-out";
  return snapshot.mode === "live" ? "unknown" : snapshot.mode;
}

export function stockLimit(snapshot: StockSnapshot, id: string) {
  if (availability(snapshot, id) === "sold-out") return 0;
  return snapshot.mode === "live" ? snapshot.quantities[id] : undefined;
}
