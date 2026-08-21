import { useEffect, useState, useCallback } from "react";
import { formatManwon } from "@/lib/format";
import { apiFetch } from "@/lib/apiClient";
import type { ErrorDetail } from "@/lib/apiError";
import type { AlertLog, TargetDirection, TargetKind, TargetRule } from "@/lib/types";
import ErrorCard from "./ErrorCard";

export default function TargetTab() {
  const [targets, setTargets] = useState<TargetRule[]>([]);
  const [alerts, setAlerts] = useState<AlertLog[]>([]);
  const [loadError, setLoadError] = useState<ErrorDetail | null>(null);
  const [formError, setFormError] = useState<ErrorDetail | null>(null);
  const [kind, setKind] = useState<TargetKind>("listing");
  const [direction, setDirection] = useState<TargetDirection>("lte");
  const [pyeongLabel, setPyeongLabel] = useState("");
  const [priceEok, setPriceEok] = useState("");
  const [priceManwon, setPriceManwon] = useState("");
  const [telegramChatId, setTelegramChatId] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(() => {
    apiFetch<{ targets: TargetRule[] }>("/api/targets").then((res) => {
      if (res.status === "success" && res.data) {
        setTargets(res.data.targets);
        setLoadError(null);
      } else {
        setLoadError(res.error ?? null);
      }
    });
    apiFetch<{ alerts: AlertLog[] }>("/api/alerts").then((res) => {
      if (res.status === "success" && res.data) setAlerts(res.data.alerts);
    });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async () => {
    const eok = Number(priceEok || "0");
    const man = Number(priceManwon || "0");
    const total = eok * 10000 + man;
    if (total <= 0) {
      alert("목표가를 입력하세요");
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      const res = await apiFetch("/api/targets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          pyeongLabel: pyeongLabel.trim() || "ALL",
          direction,
          priceManwon: total,
          telegramChatId: telegramChatId.trim() || undefined,
        }),
      });
      if (res.status !== "success") {
        setFormError(res.error ?? null);
        return;
      }
      setPriceEok("");
      setPriceManwon("");
      setPyeongLabel("");
      setTelegramChatId("");
      load();
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("이 목표가 알림을 삭제할까요?")) return;
    await apiFetch(`/api/targets/${id}`, { method: "DELETE" });
    load();
  };

  const handleToggle = async (id: string, enabled: boolean) => {
    await apiFetch(`/api/targets/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled }),
    });
    load();
  };

  return (
    <div>
      <div className="section-title">목표가 알림 등록</div>
      <div className="form-card">
        <div className="form-row">
          <label>기준</label>
          <div className="segmented">
            <button className={kind === "listing" ? "active" : ""} onClick={() => setKind("listing")}>
              호가
            </button>
            <button className={kind === "trade" ? "active" : ""} onClick={() => setKind("trade")}>
              실거래가
            </button>
          </div>
        </div>

        <div className="form-row">
          <label>평형 (비워두면 전체 평형 중 최저가 기준)</label>
          <input
            value={pyeongLabel}
            onChange={(e) => setPyeongLabel(e.target.value)}
            placeholder="예: 84A / 34평 (비워두면 전체)"
          />
        </div>

        <div className="form-row">
          <label>조건</label>
          <div className="segmented">
            <button className={direction === "lte" ? "active" : ""} onClick={() => setDirection("lte")}>
              이하로 하락 시
            </button>
            <button className={direction === "gte" ? "active" : ""} onClick={() => setDirection("gte")}>
              이상으로 상승 시
            </button>
          </div>
        </div>

        <div className="form-row">
          <label>목표가</label>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              type="number"
              value={priceEok}
              onChange={(e) => setPriceEok(e.target.value)}
              placeholder="억"
              style={{ flex: 1 }}
            />
            <input
              type="number"
              value={priceManwon}
              onChange={(e) => setPriceManwon(e.target.value)}
              placeholder="만원"
              style={{ flex: 1 }}
            />
          </div>
        </div>

        <div className="form-row">
          <label>텔레그램 Chat ID (비워두면 기본 수신자로 전송)</label>
          <input
            value={telegramChatId}
            onChange={(e) => setTelegramChatId(e.target.value)}
            placeholder="예: 1915481510 (본인 것은 @userinfobot에게 물어보면 알려줌)"
          />
        </div>

        <button className="btn-primary" onClick={handleCreate} disabled={submitting} style={{ width: "100%" }}>
          목표가 도달 시 텔레그램 알림 받기
        </button>
      </div>
      {formError && <ErrorCard error={formError} />}

      <div className="section-title">등록된 목표가 ({targets.length}건)</div>
      {loadError ? (
        <ErrorCard error={loadError} />
      ) : targets.length === 0 ? (
        <div className="empty-state">등록된 목표가가 없습니다.</div>
      ) : (
        <div className="card-list">
          {targets.map((t) => (
            <div className="target-row" key={t.id}>
              <div className="title">
                {t.kind === "listing" ? "호가" : "실거래가"} · {t.pyeongLabel === "ALL" ? "전체" : t.pyeongLabel} ·{" "}
                {t.direction === "lte" ? "이하 하락" : "이상 상승"} · {formatManwon(t.priceManwon)}
              </div>
              <div className="sub">
                {t.enabled ? (t.triggered ? "🎯 알림 발송됨 (조건 유지 중)" : "감시 중") : "일시중지됨"}
                {" · 수신: "}
                {t.telegramChatId ? `chat_id ${t.telegramChatId}` : "기본 수신자"}
              </div>
              <div className="row-actions">
                <button className="btn-secondary" onClick={() => handleToggle(t.id, !t.enabled)}>
                  {t.enabled ? "일시중지" : "재개"}
                </button>
                <button className="btn-danger-text" onClick={() => handleDelete(t.id)}>
                  삭제
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="section-title">알림 기록</div>
      {alerts.length === 0 ? (
        <div className="empty-state">아직 발송된 알림이 없습니다.</div>
      ) : (
        <div className="card-list">
          {alerts.map((a) => (
            <div className="alert-row" key={a.id}>
              {a.message}
              <div className="alert-time">{new Date(a.triggeredAt).toLocaleString("ko-KR")}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
