import { AppError, molitErrorFromResultCode } from "./apiError";
import type { TradeRecord } from "./types";

const ENDPOINT =
  "https://apis.data.go.kr/1613000/RTMSDataSvcAptTradeDev/getRTMSDataSvcAptTradeDev";

const PYEONG_PER_M2 = 1 / 3.3058;

function tag(xml: string, name: string): string | undefined {
  const m = xml.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`));
  return m ? m[1].trim() : undefined;
}

function splitItems(xml: string): string[] {
  const items: string[] = [];
  const re = /<item>([\s\S]*?)<\/item>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) items.push(m[1]);
  return items;
}

function toPyeongLabel(areaM2: number): string {
  const p = Math.round(areaM2 * PYEONG_PER_M2);
  return `${p}평`;
}

/** YYYYMM 문자열 하나에 대해 국토부 실거래가 API를 호출해 그 달의 전체 아파트 거래를 가져온다. */
async function fetchDealMonth(dealYm: string): Promise<string[]> {
  const serviceKey = process.env.MOLIT_SERVICE_KEY;
  const lawdCd = process.env.MOLIT_LAWD_CD || "11250";
  if (!serviceKey) {
    throw new AppError(
      "MOLIT_KEY_MISSING",
      "국토교통부 실거래가 API 키가 설정되지 않았습니다.",
      "web/.env의 MOLIT_SERVICE_KEY가 비어있음",
      "data.go.kr에서 '국토교통부_아파트매매 실거래자료' 활용신청 후 발급받은 키를 .env에 넣어주세요."
    );
  }

  const items: string[] = [];
  let pageNo = 1;
  const numOfRows = 1000;
  // 페이지네이션 — totalCount를 보고 필요한 만큼만 더 돈다.
  for (;;) {
    const url = new URL(ENDPOINT);
    // serviceKey는 data.go.kr이 발급 시점에 이미 URL 인코딩된 값을 주는 경우가 많아
    // 그대로 쿼리스트링에 붙이고(searchParams.set은 재인코딩함) 이중 인코딩을 피한다.
    const qs = new URLSearchParams({
      LAWD_CD: lawdCd,
      DEAL_YMD: dealYm,
      pageNo: String(pageNo),
      numOfRows: String(numOfRows),
    });
    const fullUrl = `${url.toString()}?serviceKey=${serviceKey}&${qs.toString()}`;

    const res = await fetch(fullUrl);
    const body = await res.text();
    if (!res.ok) {
      throw new AppError(
        "MOLIT_API_ERROR",
        "국토교통부 API 서버 연결에 실패했습니다.",
        `HTTP ${res.status}: ${body.slice(0, 300)}`,
        "잠시 후 다시 시도해주세요."
      );
    }
    const resultCode = tag(body, "resultCode");
    // '03'(NODATA_ERROR)는 실패가 아니라 "조회 성공, 해당 월 거래 0건" — 에러로 취급하지 않는다.
    if (resultCode === "03") {
      break;
    }
    if (resultCode && resultCode !== "000" && resultCode !== "00") {
      throw molitErrorFromResultCode(resultCode, tag(body, "resultMsg") || "");
    }

    const pageItems = splitItems(body);
    items.push(...pageItems);

    const totalCount = Number(tag(body, "totalCount") || "0");
    if (pageItems.length === 0 || pageNo * numOfRows >= totalCount) break;
    pageNo += 1;
  }
  return items;
}

function parseTrade(itemXml: string, collectedAt: string): TradeRecord | null {
  const aptNm = tag(itemXml, "aptNm");
  const dealAmountRaw = tag(itemXml, "dealAmount");
  const excluUseAr = tag(itemXml, "excluUseAr");
  const dealYear = tag(itemXml, "dealYear");
  const dealMonth = tag(itemXml, "dealMonth");
  const dealDay = tag(itemXml, "dealDay");
  const floor = tag(itemXml, "floor");
  if (!aptNm || !dealAmountRaw || !excluUseAr || !dealYear || !dealMonth || !dealDay) {
    return null;
  }

  const priceManwon = Number(dealAmountRaw.replace(/[,\s]/g, ""));
  const areaM2 = Number(excluUseAr);
  const dealDate = `${dealYear}-${dealMonth.padStart(2, "0")}-${dealDay.padStart(2, "0")}`;
  const dong = tag(itemXml, "aptDong");
  const cancelled = (tag(itemXml, "cdealType") || "").trim() === "해제";

  const key = [aptNm, dealDate, excluUseAr, floor, dealAmountRaw.replace(/[,\s]/g, "")].join("|");

  return {
    key,
    dealDate,
    aptName: aptNm,
    areaM2,
    pyeongLabel: toPyeongLabel(areaM2),
    floor: Number(floor || "0"),
    priceManwon,
    dong: dong && dong !== "-" ? dong : undefined,
    cancelled,
    collectedAt,
  };
}

/**
 * 최근 monthsBack개월(현재월 포함) 실거래가를 조회해 "그라시움" 포함 단지만 필터링한다.
 * 늦게 신고되거나 해제되는 거래를 잡기 위해 매번 최근 몇 달을 다시 조회한다(최초 실행 시 과거 이력도 채워짐).
 */
export async function fetchRecentTrades(monthsBack = 3): Promise<TradeRecord[]> {
  const nameFilter = process.env.MOLIT_COMPLEX_NAME_FILTER || "그라시움";
  const collectedAt = new Date().toISOString();
  const now = new Date();
  const trades: TradeRecord[] = [];

  for (let i = 0; i < monthsBack; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const ym = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}`;
    const items = await fetchDealMonth(ym);
    for (const raw of items) {
      const trade = parseTrade(raw, collectedAt);
      if (trade && trade.aptName.includes(nameFilter)) {
        trades.push(trade);
      }
    }
  }
  return trades;
}
