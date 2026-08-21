// 국토부 실거래가를 주기적으로 폴링하는 독립 프로세스.
// Next.js 서버(next start)와 별도로 계속 떠 있어야 하는 백그라운드 워커라서
// `npm run scheduler`로 따로 실행한다 (예: pm2, systemd, tmux 등으로 상시 구동).
import fs from "fs";
import path from "path";

function loadEnv(): void {
  const envPath = path.join(__dirname, "..", ".env");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf-8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim();
    if (!(key in process.env)) process.env[key] = value;
  }
}

loadEnv();

// dotenv 로드 이후에 import해야 lib 모듈들이 process.env를 정상적으로 읽는다.
/* eslint-disable @typescript-eslint/no-var-requires */
const { syncTrades } = require("../src/lib/tradesStore") as typeof import("../src/lib/tradesStore");

async function tick(): Promise<void> {
  const now = new Date().toISOString();
  try {
    const result = await syncTrades();
    console.log(`[scheduler ${now}] MOLIT 동기화 완료 — 신규조회 ${result.fetched}건, 누적 ${result.total}건`);
  } catch (err) {
    console.error(`[scheduler ${now}] MOLIT 동기화 실패:`, err);
  }
}

async function main(): Promise<void> {
  const intervalMin = Number(process.env.MOLIT_POLL_INTERVAL_MIN || "60");
  console.log(`[scheduler] 시작 — ${intervalMin}분마다 국토부 실거래가 동기화`);
  await tick();
  setInterval(tick, intervalMin * 60 * 1000);
}

main();
