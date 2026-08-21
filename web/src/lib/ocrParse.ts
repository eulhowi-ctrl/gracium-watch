export interface OcrCandidate {
  pyeongLabel: string;
  priceManwon: number;
  sourceLine: string;
}

const PRICE_RE = /(\d+)\s*억(?:\s*([\d,]+))?|^\s*([\d,]{4,})\s*만?\s*$/;
// 네이버 앱 매물 카드의 평형/타입 라벨 — "84A", "59B", "114", "20평" 등. 가격/층수 줄과
// 헷갈리지 않도록 "억"/"만원"/"층"이 포함된 줄은 제외한다.
const TYPE_RE = /^\s*(\d{2,3}\s*[A-Za-z]?)\s*(?:평|타입|㎡)?\s*$/;

function toManwon(m: RegExpMatchArray): number | null {
  if (m[1] !== undefined) {
    const eok = Number(m[1]);
    const man = m[2] ? Number(m[2].replace(/,/g, "")) : 0;
    return eok * 10000 + man;
  }
  if (m[3] !== undefined) {
    return Number(m[3].replace(/,/g, ""));
  }
  return null;
}

/**
 * OCR 원문(줄바꿈 포함)에서 (평형, 가격) 후보를 추출한다.
 * 네이버 앱 캡처의 정확한 레이아웃을 알 수 없어 휴리스틱으로 짠 것 — 오탐/누락이 있을 수
 * 있으므로 반드시 사용자가 검수한 뒤 저장하도록 UI에서 강제한다(자동 저장 금지).
 */
export function parseOcrText(rawText: string): OcrCandidate[] {
  const lines = rawText
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const candidates: OcrCandidate[] = [];
  let lastType: string | null = null;

  for (const line of lines) {
    const typeMatch = line.match(TYPE_RE);
    if (typeMatch && !PRICE_RE.test(line)) {
      lastType = typeMatch[1].replace(/\s+/g, "");
      continue;
    }

    const priceMatch = line.match(PRICE_RE);
    if (priceMatch) {
      const price = toManwon(priceMatch);
      if (price && price >= 1000) {
        // 1000만원 미만은 오인식 가능성이 높아 후보에서 제외
        candidates.push({
          pyeongLabel: lastType ?? "미상",
          priceManwon: price,
          sourceLine: line,
        });
      }
    }
  }

  return candidates;
}
