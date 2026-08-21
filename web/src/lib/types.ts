// 평형(면적) 단위로 그룹핑되는 모든 화면의 공통 키. 호가는 네이버가 주는 라벨(예: "84A")을
// 그대로 쓰고, 실거래가는 전용면적(m²)에서 환산한 평형 문자열(예: "34평")을 쓴다 — 두 값이
// 완전히 같은 체계는 아니라서 화면에서는 pyeongLabel을 그대로 노출하고 굳이 맞추지 않는다.
export interface ListingArticle {
  articleNo: string;
  pyeongLabel: string; // 네이버 표기 그대로 (예: "84A")
  areaM2: number;
  floor: string; // 네이버는 "중/15" 같은 문자열로 줌
  priceManwon: number; // 매매 호가, 만원 단위
  dealType?: string; // 매매/전세/월세 등
  realtorName?: string;
  confirmDate?: string;
}

export interface ListingSnapshot {
  collectedAt: string; // ISO — 국내 PC 폴러가 이 스냅샷을 수집한 시각
  articles: ListingArticle[];
}

export interface TradeRecord {
  key: string; // dedupe용 복합키
  dealDate: string; // YYYY-MM-DD
  aptName: string;
  areaM2: number;
  pyeongLabel: string; // areaM2에서 환산 (1평=3.3058㎡)
  floor: number;
  priceManwon: number;
  dong?: string;
  cancelled: boolean; // 국토부 "해제여부" — 계약 해제된 거래
  collectedAt: string;
}

export type TargetKind = "listing" | "trade";
export type TargetDirection = "lte" | "gte"; // lte=이하로 떨어지면, gte=이상으로 오르면

export interface TargetRule {
  id: string;
  kind: TargetKind;
  pyeongLabel: string; // "ALL"이면 평형 무관, 전체 최저가 기준
  direction: TargetDirection;
  priceManwon: number;
  enabled: boolean;
  createdAt: string;
  triggered: boolean; // 조건 충족 후 알림을 이미 보낸 상태 — 조건에서 벗어나야 다시 알림 가능
  lastNotifiedAt: string | null;
  lastNotifiedPrice: number | null;
  telegramChatId: string | null; // null이면 .env의 TELEGRAM_CHAT_ID(기본 수신자)로 전송
}

export interface AlertLog {
  id: string;
  targetId: string;
  price: number;
  triggeredAt: string;
  message: string;
}
