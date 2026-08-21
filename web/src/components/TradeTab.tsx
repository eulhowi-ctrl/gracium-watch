import { useEffect, useState, useCallback, useMemo } from "react";
import { formatManwon } from "@/lib/format";
import { apiFetch } from "@/lib/apiClient";
import type { ErrorDetail } from "@/lib/apiError";
import type { TradeRecord } from "@/lib/types";
import ErrorCard from "./ErrorCard";
import PriceHistoryChart, { type ChartPoint } from "./PriceHistoryChart";

interface TradesResponse {
  trades: TradeRecord[];
  lowestByPyeong: Record<string, number>;
}

interface ListingsResponse {
  lowestByPyeong: Record<string, number>;
}

export default function TradeTab() {
  const [data, setData] = useState<TradesResponse | null>(null);
  const [listingLowest, setListingLowest] = useState<Record<string, number>>({});
  const [error, setError] = useState<ErrorDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<ErrorDetail | null>(null);
  const [chartPyeong, setChartPyeong] = useState<string>("");

  const load = useCallback(() => {
    setLoading(true);
    apiFetch<TradesResponse>("/api/trades").then((res) => {
      if (res.status === "success" && res.data) {
        setData(res.data);
        setError(null);
        setChartPyeong((prev) => prev || Object.keys(res.data!.lowestByPyeong).sort()[0] || "");
      } else {
        setError(res.error ?? null);
      }
      setLoading(false);
    });
    apiFetch<ListingsResponse>("/api/listings").then((res) => {
      if (res.status === "success" && res.data) setListingLowest(res.data.lowestByPyeong);
    });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSync = async () => {
    setSyncing(true);
    setSyncError(null);
    try {
      const res = await apiFetch("/api/trades/sync", { method: "POST" });
      if (res.status !== "success") {
        setSyncError(res.error ?? null);
        return;
      }
      load();
    } finally {
      setSyncing(false);
    }
  };

  const pyeongList = data ? Object.keys(data.lowestByPyeong).sort() : [];
  const trades = data?.trades ?? [];

  const chartPoints: ChartPoint[] = useMemo(() => {
    if (!chartPyeong) return [];
    return trades
      .filter((t) => t.pyeongLabel === chartPyeong && !t.cancelled)
      .sort((a, b) => (a.dealDate > b.dealDate ? 1 : -1))
      .map((t) => ({ label: t.dealDate.slice(2), price: t.priceManwon }));
  }, [trades, chartPyeong]);

  const comparisonRows = useMemo(() => {
    if (!data) return [];
    const pyeongs = new Set([...Object.keys(data.lowestByPyeong), ...Object.keys(listingLowest)]);
    return Array.from(pyeongs)
      .filter((p) => data.lowestByPyeong[p] !== undefined && listingLowest[p] !== undefined)
      .sort()
      .map((p) => {
        const trade = data.lowestByPyeong[p];
        const listing = listingLowest[p];
        const gapPct = ((listing - trade) / trade) * 100;
        return { pyeong: p, trade, listing, gapPct };
      });
  }, [data, listingLowest]);

  if (loading && !data && !error) return <div className="empty-state">불러오는 중…</div>;

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 4,
        }}
      >
        <span style={{ fontSize: 12, color: "var(--text-sub)" }}>
          국토교통부 실거래가 공개시스템 기준 · 계약일로부터 통상 익월 말 확정 공개
        </span>
      </div>
      <button className="btn-primary" onClick={handleSync} disabled={syncing} style={{ width: "100%", marginBottom: 10 }}>
        {syncing ? "조회 중…" : "지금 새로고침"}
      </button>

      {syncError && <ErrorCard error={syncError} />}
      {error && <ErrorCard error={error} />}

      {!error && (
        <>
          {pyeongList.length > 0 && (
            <>
              <div className="section-title">평형별 최근 최저 실거래가</div>
              <div className="summary-grid">
                {pyeongList.map((pyeong) => (
                  <div className="summary-card" key={pyeong}>
                    <div className="pyeong">{pyeong}</div>
                    <div className="price">{formatManwon(data!.lowestByPyeong[pyeong])}</div>
                  </div>
                ))}
              </div>

              <div
                className="section-title"
                style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}
              >
                <span>실거래가 추이</span>
                <select value={chartPyeong} onChange={(e) => setChartPyeong(e.target.value)} style={{ fontSize: 12.5 }}>
                  {pyeongList.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div className="card-list" style={{ padding: "8px 4px" }}>
                <PriceHistoryChart points={chartPoints} />
              </div>
            </>
          )}

          {comparisonRows.length > 0 && (
            <>
              <div className="section-title">호가 vs 실거래가 비교</div>
              <div className="card-list">
                {comparisonRows.map((r) => (
                  <div className="list-item" key={r.pyeong}>
                    <div className="left">
                      <div className="price">
                        <span className="badge">{r.pyeong}</span>
                        실거래 {formatManwon(r.trade)} · 호가 {formatManwon(r.listing)}
                      </div>
                      <div className="detail">
                        호가가 실거래 대비 {r.gapPct >= 0 ? "+" : ""}
                        {r.gapPct.toFixed(1)}%
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          <div className="section-title">실거래 내역 ({trades.length}건)</div>
          {trades.length === 0 ? (
            <div className="empty-state">
              아직 조회된 실거래가 없습니다. &quot;지금 새로고침&quot;을 눌러 국토부 API에서
              가져와 보세요 (MOLIT_SERVICE_KEY 설정 필요).
            </div>
          ) : (
            <div className="card-list">
              {trades.map((t) => (
                <div className="list-item" key={t.key}>
                  <div className="left">
                    <div className="price">
                      <span className="badge">{t.pyeongLabel}</span>
                      {t.cancelled && <span className="badge cancelled">해제</span>}
                      {formatManwon(t.priceManwon)}
                    </div>
                    <div className="detail">
                      {t.dealDate} · {t.floor}층 · {t.areaM2}㎡ {t.dong ? `· ${t.dong}동` : ""}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
