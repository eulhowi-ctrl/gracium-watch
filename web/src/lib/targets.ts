import { randomUUID } from "crypto";
import { readStore, updateStore } from "./store";
import { sendTelegramMessage } from "./telegram";
import { getConfig } from "./config";
import type { AlertLog, TargetKind, TargetRule } from "./types";

const TARGETS_FILE = "targets";
const ALERTS_FILE = "alerts";

export function listTargets(): TargetRule[] {
  return readStore<TargetRule[]>(TARGETS_FILE, []);
}

export async function createTarget(input: {
  kind: TargetKind;
  pyeongLabel: string;
  direction: "lte" | "gte";
  priceManwon: number;
  telegramChatId?: string | null;
}): Promise<TargetRule> {
  const rule: TargetRule = {
    id: randomUUID(),
    kind: input.kind,
    pyeongLabel: input.pyeongLabel || "ALL",
    direction: input.direction,
    priceManwon: input.priceManwon,
    enabled: true,
    createdAt: new Date().toISOString(),
    triggered: false,
    lastNotifiedAt: null,
    lastNotifiedPrice: null,
    telegramChatId: input.telegramChatId?.trim() || null,
  };
  await updateStore<TargetRule[]>(TARGETS_FILE, [], (rules) => [...rules, rule]);
  return rule;
}

export async function deleteTarget(id: string): Promise<void> {
  await updateStore<TargetRule[]>(TARGETS_FILE, [], (rules) =>
    rules.filter((r) => r.id !== id)
  );
}

export async function setTargetEnabled(id: string, enabled: boolean): Promise<void> {
  await updateStore<TargetRule[]>(TARGETS_FILE, [], (rules) =>
    rules.map((r) => (r.id === id ? { ...r, enabled } : r))
  );
}

function labelFor(kind: TargetKind, rule: TargetRule): string {
  const type = kind === "listing" ? "호가" : "실거래가";
  const scope = rule.pyeongLabel === "ALL" ? "전체 평형" : rule.pyeongLabel;
  const dir = rule.direction === "lte" ? "이하로 하락" : "이상으로 상승";
  return `${type} ${scope} ${rule.priceManwon.toLocaleString()}만원 ${dir}`;
}

function formatManwon(v: number): string {
  const eok = Math.floor(v / 10000);
  const rest = v % 10000;
  if (eok <= 0) return `${v.toLocaleString()}만원`;
  return rest > 0 ? `${eok}억 ${rest.toLocaleString()}만원` : `${eok}억`;
}

/**
 * 평형별 최신가(만원) 맵을 받아 등록된 목표가 규칙과 비교한다.
 * "ALL" 규칙은 전달된 값 중 최저가로 판정한다.
 * 조건을 새로 충족(triggered: false -> true)하는 순간에만 텔레그램을 보낸다 — 매 폴링마다 스팸 방지.
 * 조건을 벗어나면 triggered를 리셋해서 다음 크로스 때 다시 알림이 가도록 한다.
 */
export async function checkTargets(
  kind: TargetKind,
  latestByPyeong: Record<string, number>
): Promise<AlertLog[]> {
  const values = Object.values(latestByPyeong);
  if (values.length === 0) return [];
  const overallMin = Math.min(...values);
  const fired: AlertLog[] = [];
  const firedChatIds = new Map<string, string | null>(); // alertId -> 수신 chat_id

  await updateStore<TargetRule[]>(TARGETS_FILE, [], (rules) =>
    rules.map((rule) => {
      if (rule.kind !== kind || !rule.enabled) return rule;
      const price =
        rule.pyeongLabel === "ALL" ? overallMin : latestByPyeong[rule.pyeongLabel];
      if (price === undefined) return rule;

      const conditionMet =
        rule.direction === "lte" ? price <= rule.priceManwon : price >= rule.priceManwon;

      if (conditionMet && !rule.triggered) {
        const message =
          `🎯 목표가 도달\n${labelFor(kind, rule)}\n` +
          `현재가: ${formatManwon(price)}`;
        const alertId = randomUUID();
        fired.push({
          id: alertId,
          targetId: rule.id,
          price,
          triggeredAt: new Date().toISOString(),
          message,
        });
        firedChatIds.set(alertId, rule.telegramChatId);
        return {
          ...rule,
          triggered: true,
          lastNotifiedAt: new Date().toISOString(),
          lastNotifiedPrice: price,
        };
      }

      if (!conditionMet && rule.triggered) {
        return { ...rule, triggered: false };
      }
      return rule;
    })
  );

  if (fired.length > 0) {
    await updateStore<AlertLog[]>(ALERTS_FILE, [], (alerts) => [...alerts, ...fired]);
    if (getConfig().alertsEnabled) {
      // 목표가마다 지정된 chat_id로 개인화 전송(없으면 telegram.ts가 .env 기본값으로 폴백).
      for (const alert of fired) {
        await sendTelegramMessage(alert.message, firedChatIds.get(alert.id));
      }
    } else {
      console.log(`[targets] 알림 ${fired.length}건 발생했으나 전체 알림이 꺼져있어 텔레그램 전송 생략`);
    }
  }
  return fired;
}

export function listAlerts(): AlertLog[] {
  return readStore<AlertLog[]>(ALERTS_FILE, []).slice(-100).reverse();
}
