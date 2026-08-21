import { useState } from "react";
import ListingTab from "@/components/ListingTab";
import TradeTab from "@/components/TradeTab";
import TargetTab from "@/components/TargetTab";
import SettingsTab from "@/components/SettingsTab";

type Tab = "listing" | "trade" | "target" | "settings";

const TABS: { key: Tab; label: string }[] = [
  { key: "listing", label: "호가" },
  { key: "trade", label: "실거래가" },
  { key: "target", label: "목표가" },
  { key: "settings", label: "설정" },
];

export default function Home() {
  const [tab, setTab] = useState<Tab>("listing");

  return (
    <div className="app-shell">
      <header className="app-header">
        <h1 className="app-title">
          그라시움<span>워치</span>
        </h1>
        <p className="app-subtitle">고덕그라시움 매매 시세 추적</p>
        <div className="tab-bar">
          {TABS.map((t) => (
            <button
              key={t.key}
              className={`tab-btn ${tab === t.key ? "active" : ""}`}
              onClick={() => setTab(t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>
      <main className="tab-content">
        {tab === "listing" && (
          <div className="source-note">📌 출처: 네이버 부동산 (연구용 크롤링, 국내 PC에서 수집)</div>
        )}
        {tab === "trade" && <div className="source-note">📌 출처: 국토교통부 실거래가 공개시스템 API</div>}
        {tab === "listing" && <ListingTab />}
        {tab === "trade" && <TradeTab />}
        {tab === "target" && <TargetTab />}
        {tab === "settings" && <SettingsTab />}
      </main>
      <footer className="app-footer">
        ⚠️ 본 웹앱은 네이버 부동산 및 국토교통부 데이터를 활용한 개인 연구(非상업) 목적의
        프로토타입입니다. 제공된 정보는 참고용이며, 실제 거래 시 반드시 공식 채널을 통해
        확인하시기 바랍니다.
      </footer>
    </div>
  );
}
