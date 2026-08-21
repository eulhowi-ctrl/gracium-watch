import { readStore, updateStore } from "./store";
import { fetchRecentTrades } from "./molit";
import { checkTargets } from "./targets";
import type { TradeRecord } from "./types";

const TRADES_FILE = "trades";

export function listTrades(): TradeRecord[] {
  return readStore<TradeRecord[]>(TRADES_FILE, []);
}

export function lowestActiveTradeByPyeong(): Record<string, number> {
  const trades = listTrades().filter((t) => !t.cancelled);
  const byPyeong: Record<string, number> = {};
  for (const t of trades) {
    if (byPyeong[t.pyeongLabel] === undefined || t.priceManwon < byPyeong[t.pyeongLabel]) {
      byPyeong[t.pyeongLabel] = t.priceManwon;
    }
  }
  return byPyeong;
}

/** 국토부 API를 호출해 최신 실거래가를 가져오고, 기존 기록과 key로 upsert(해제여부 갱신 포함)한다. */
export async function syncTrades(): Promise<{ fetched: number; total: number }> {
  const fresh = await fetchRecentTrades(3);

  const merged = await updateStore<TradeRecord[]>(TRADES_FILE, [], (current) => {
    const byKey = new Map(current.map((t) => [t.key, t]));
    for (const t of fresh) byKey.set(t.key, t); // 최신 조회 결과로 덮어씀 — 해제 처리 등 반영
    return Array.from(byKey.values()).sort((a, b) => (a.dealDate < b.dealDate ? 1 : -1));
  });

  const fired = await checkTargets("trade", lowestActiveTradeByPyeong());
  if (fired.length > 0) {
    console.log(`[molit] 목표가 알림 ${fired.length}건 발송`);
  }

  return { fetched: fresh.length, total: merged.length };
}
