import { readStore, updateStore } from "./store";
import { checkTargets } from "./targets";
import type { ListingArticle, ListingSnapshot } from "./types";

const LISTINGS_FILE = "listings";
const MAX_SNAPSHOTS = 300; // 국내 PC 폴러가 1시간 간격으로 올리는 기준 약 12일치 분량

export function listSnapshots(): ListingSnapshot[] {
  return readStore<ListingSnapshot[]>(LISTINGS_FILE, []);
}

export function latestSnapshot(): ListingSnapshot | null {
  const snapshots = listSnapshots();
  return snapshots.length > 0 ? snapshots[snapshots.length - 1] : null;
}

export function lowestByPyeong(articles: ListingArticle[]): Record<string, number> {
  const result: Record<string, number> = {};
  for (const a of articles) {
    if (result[a.pyeongLabel] === undefined || a.priceManwon < result[a.pyeongLabel]) {
      result[a.pyeongLabel] = a.priceManwon;
    }
  }
  return result;
}

/** 스냅샷 전체 이력에서 평형별 역대 최저가 — "지금까지 본 가장 싼 값" 참고용. */
export function allTimeLowestByPyeong(): Record<string, number> {
  const result: Record<string, number> = {};
  for (const snap of listSnapshots()) {
    for (const [pyeong, price] of Object.entries(lowestByPyeong(snap.articles))) {
      if (result[pyeong] === undefined || price < result[pyeong]) {
        result[pyeong] = price;
      }
    }
  }
  return result;
}

/** 차트용 — 스냅샷마다의 평형별 최저가를 시간순으로 반환. */
export function historySeries(): { collectedAt: string; lowestByPyeong: Record<string, number> }[] {
  return listSnapshots().map((snap) => ({
    collectedAt: snap.collectedAt,
    lowestByPyeong: lowestByPyeong(snap.articles),
  }));
}

/** 국내 PC 폴러가 올린 매물 목록 한 회분을 새 스냅샷으로 저장하고 목표가를 체크한다. */
export async function ingestListings(articles: ListingArticle[]): Promise<ListingSnapshot> {
  const snapshot: ListingSnapshot = {
    collectedAt: new Date().toISOString(),
    articles,
  };

  await updateStore<ListingSnapshot[]>(LISTINGS_FILE, [], (current) => {
    const next = [...current, snapshot];
    return next.length > MAX_SNAPSHOTS ? next.slice(next.length - MAX_SNAPSHOTS) : next;
  });

  const fired = await checkTargets("listing", lowestByPyeong(articles));
  if (fired.length > 0) {
    console.log(`[listings] 목표가 알림 ${fired.length}건 발송`);
  }

  return snapshot;
}
