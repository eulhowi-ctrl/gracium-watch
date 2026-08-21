import type { NextApiRequest, NextApiResponse } from "next";
import { ingestListings } from "@/lib/listingsStore";
import { AppError, sendFail, sendOk } from "@/lib/apiError";

interface ManualEntry {
  pyeongLabel: string;
  priceManwon: number;
  areaM2?: number;
  floor?: string;
}

// 웹앱 화면(같은 origin)에서 OCR 결과를 사용자가 검수/수정한 뒤 저장할 때 쓰는 엔드포인트.
// /api/listings/ingest(외부 국내 PC 폴러 전용, 공유 시크릿 필요)와 달리 브라우저에서
// 바로 호출하는 용도라 시크릿을 요구하지 않는다.
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    sendFail(res, new AppError("INGEST_INVALID_BODY", "POST만 지원합니다.", "", ""), 405);
    return;
  }

  const body = req.body as { entries?: ManualEntry[] };
  if (!Array.isArray(body?.entries) || body.entries.length === 0) {
    sendFail(
      res,
      new AppError("INGEST_INVALID_BODY", "저장할 항목이 없습니다.", "entries 배열이 비어있음", ""),
      400
    );
    return;
  }
  const invalid = body.entries.find(
    (e) => typeof e.pyeongLabel !== "string" || typeof e.priceManwon !== "number" || e.priceManwon <= 0
  );
  if (invalid) {
    sendFail(
      res,
      new AppError(
        "INGEST_INVALID_BODY",
        "입력값이 올바르지 않습니다.",
        "pyeongLabel/priceManwon 확인 필요",
        "평형과 가격(만원, 양수)을 다시 확인하세요."
      ),
      400
    );
    return;
  }

  const now = Date.now();
  const articles = body.entries.map((e, i) => ({
    articleNo: `manual-${now}-${i}`,
    pyeongLabel: e.pyeongLabel,
    areaM2: e.areaM2 ?? 0,
    floor: e.floor ?? "",
    priceManwon: e.priceManwon,
    dealType: "매매(수동입력)",
  }));

  const snapshot = await ingestListings(articles);
  sendOk(res, { collectedAt: snapshot.collectedAt, count: snapshot.articles.length });
}
