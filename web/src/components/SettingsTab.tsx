import { useEffect, useState, useCallback } from "react";
import { apiFetch } from "@/lib/apiClient";
import type { ErrorDetail } from "@/lib/apiError";
import ErrorCard from "./ErrorCard";

interface ConfigResponse {
  alertsEnabled: boolean;
  molitPollIntervalMin: number;
  telegramConfigured: boolean;
  molitKeyConfigured: boolean;
}

export default function SettingsTab() {
  const [config, setConfig] = useState<ConfigResponse | null>(null);
  const [error, setError] = useState<ErrorDetail | null>(null);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);

  const load = useCallback(() => {
    apiFetch<ConfigResponse>("/api/config").then((res) => {
      if (res.status === "success" && res.data) {
        setConfig(res.data);
        setError(null);
      } else {
        setError(res.error ?? null);
      }
    });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggleAlerts = async () => {
    if (!config) return;
    const next = !config.alertsEnabled;
    setConfig({ ...config, alertsEnabled: next });
    await apiFetch("/api/config", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ alertsEnabled: next }),
    });
  };

  const testTelegram = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await apiFetch("/api/config/test-telegram", { method: "POST" });
      setTestResult(res.status === "success" ? "테스트 메시지를 전송했습니다. 텔레그램을 확인하세요." : res.error?.message ?? "실패");
    } finally {
      setTesting(false);
    }
  };

  if (error) return <ErrorCard error={error} />;
  if (!config) return <div className="empty-state">불러오는 중…</div>;

  return (
    <div>
      <div className="section-title">알림</div>
      <div className="form-card" style={{ marginBottom: 16 }}>
        <div className="target-row" style={{ padding: 0, border: "none" }}>
          <div className="row-actions" style={{ marginTop: 0 }}>
            <div>
              <div className="title">전체 알림</div>
              <div className="sub">
                {config.alertsEnabled ? "목표가 도달 시 텔레그램으로 알림을 보냅니다" : "모든 목표가 알림이 일시 중지되어 있습니다"}
              </div>
            </div>
            <button className={config.alertsEnabled ? "btn-primary" : "btn-secondary"} onClick={toggleAlerts}>
              {config.alertsEnabled ? "켜짐" : "꺼짐"}
            </button>
          </div>
        </div>
      </div>

      <div className="section-title">연동 상태</div>
      <div className="card-list" style={{ marginBottom: 16 }}>
        <div className="list-item">
          <div className="left">
            <div className="detail">국토부 실거래가 API 키</div>
          </div>
          <div className="right">{config.molitKeyConfigured ? "✅ 설정됨" : "❌ 미설정"}</div>
        </div>
        <div className="list-item">
          <div className="left">
            <div className="detail">실거래가 자동 수집 주기</div>
          </div>
          <div className="right">{config.molitPollIntervalMin}분마다</div>
        </div>
        <div className="list-item">
          <div className="left">
            <div className="detail">텔레그램 봇 연동</div>
          </div>
          <div className="right">{config.telegramConfigured ? "✅ 설정됨" : "❌ 미설정"}</div>
        </div>
      </div>

      <button className="btn-secondary" onClick={testTelegram} disabled={testing} style={{ width: "100%" }}>
        {testing ? "전송 중…" : "텔레그램 테스트 알림 보내기"}
      </button>
      {testResult && (
        <div style={{ fontSize: 12.5, color: "var(--text-sub)", marginTop: 8, textAlign: "center" }}>
          {testResult}
        </div>
      )}

      <div className="section-title">참고</div>
      <div className="empty-state" style={{ padding: "12px 0", textAlign: "left" }}>
        네이버 부동산 호가 수집은 국내 PC에서 별도로 실행하는 poller/naver_price_poller.py가
        담당합니다(이 서버는 네이버 접속이 차단되어 직접 수집할 수 없음). 자세한 내용은
        저장소의 poller/README.md 참고. 본 서비스의 데이터 수집은 개인적·비상업적 모니터링
        목적으로만 사용합니다.
      </div>
    </div>
  );
}
