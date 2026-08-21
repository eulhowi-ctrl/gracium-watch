import { useEffect, useState, useCallback, useMemo } from "react";
import { formatManwon, formatRelativeTime } from "@/lib/format";
import { apiFetch } from "@/lib/apiClient";
import type { ErrorDetail } from "@/lib/apiError";
import type { ListingArticle } from "@/lib/types";
import ErrorCard from "./ErrorCard";
import PriceHistoryChart, { type ChartPoint } from "./PriceHistoryChart";
import OcrUploadPanel from "./OcrUploadPanel";

interface ListingsResponse {
  collectedAt: string | null;
  articles: ListingArticle[];
  lowestByPyeong: Record<string, number>;
  allTimeLowestByPyeong: Record<string, number>;
}

interface HistoryResponse {
  history: { collectedAt: string; lowestByPyeong: Record<string, number> }[];
}

export default function ListingTab() {
  const [data, setData] = useState<ListingsResponse | null>(null);
  const [history, setHistory] = useState<HistoryResponse["history"]>([]);
  const [error, setError] = useState<ErrorDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [chartPyeong, setChartPyeong] = useState<string>("");

  const load = useCallback(() => {
    setLoading(true);
    apiFetch<ListingsResponse>("/api/listings").then((res) => {
      if (res.status === "success" && res.data) {
        setData(res.data);
        setError(null);
        setChartPyeong((prev) => prev || Object.keys(res.data!.lowestByPyeong).sort()[0] || "");
      } else {
        setError(res.error ?? null);
      }
      setLoading(false);
    });
    apiFetch<HistoryResponse>("/api/listings/history").then((res) => {
      if (res.status === "success" && res.data) setHistory(res.data.history);
    });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const chartPoints: ChartPoint[] = useMemo(() => {
    if (!chartPyeong) return [];
    return history
      .filter((h) => h.lowestByPyeong[chartPyeong] !== undefined)
      .map((h) => ({
        label: new Date(h.collectedAt).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit" }),
        price: h.lowestByPyeong[chartPyeong],
      }));
  }, [history, chartPyeong]);

  if (loading && !data && !error) return <div className="empty-state">불러오는 중…</div>;
  if (error) return <ErrorCard error={error} />;
  if (!data || data.articles.length === 0) {
    return (
      <div>
        <OcrUploadPanel onSaved={load} />
        <div className="empty-state">
          아직 수집된 매물 호가가 없습니다.
          <br />
          위에서 네이버 부동산 앱 스크린샷을 올리면 여기 표시됩니다. (국내 PC가 있다면
          poller/naver_price_poller.py 로 자동화도 가능)
        </div>
      </div>
    );
  }

  const pyeongList = Object.keys(data.lowestByPyeong).sort();
  const sortedArticles = [...data.articles].sort((a, b) => a.priceManwon - b.priceManwon);

  return (
    <div>
      <OcrUploadPanel onSaved={load} />
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 4,
        }}
      >
        <span style={{ fontSize: 12, color: "var(--text-sub)" }}>
          최근 수집: {formatRelativeTime(data.collectedAt)}
        </span>
        <button className="btn-secondary" onClick={load}>
          새로고침
        </button>
      </div>

      <div className="section-title">평형별 최저 호가</div>
      <div className="summary-grid">
        {pyeongList.map((pyeong) => (
          <div className="summary-card" key={pyeong}>
            <div className="pyeong">{pyeong}</div>
            <div className="price">{formatManwon(data.lowestByPyeong[pyeong])}</div>
            <div className="meta">
              역대 최저 {formatManwon(data.allTimeLowestByPyeong[pyeong] ?? data.lowestByPyeong[pyeong])}
            </div>
          </div>
        ))}
      </div>

      <div
        className="section-title"
        style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}
      >
        <span>호가 추이</span>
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

      <div className="section-title">전체 매물 ({sortedArticles.length}건, 가격순)</div>
      <div className="card-list">
        {sortedArticles.map((a) => (
          <div className="list-item" key={a.articleNo}>
            <div className="left">
              <div className="price">
                <span className="badge">{a.pyeongLabel}</span>
                {formatManwon(a.priceManwon)}
              </div>
              <div className="detail">
                {a.floor} · {a.areaM2 ? `${a.areaM2}㎡` : ""} {a.realtorName ?? ""}
              </div>
            </div>
            <div className="right">{a.confirmDate ?? ""}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
