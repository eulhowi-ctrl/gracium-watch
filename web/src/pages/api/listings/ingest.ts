import type { NextApiRequest, NextApiResponse } from "next";
import { ingestListings } from "@/lib/listingsStore";
import { AppError, sendFail, sendOk } from "@/lib/apiError";
import type { ListingArticle } from "@/lib/types";

// 국내 PC에서 도는 poller/naver_price_poller.py가 스크래핑 결과를 올리는 엔드포인트.
// 이 서버 자체는 네이버 부동산에 접근할 수 없으므로(해외 IP 차단), 수집은 항상 외부에서 일어나고
// 여기서는 받아서 저장 + 목표가 체크만 한다.
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    sendFail(
      res,
      new AppError("INGEST_INVALID_BODY", "POST만 지원합니다.", `실제 method=${req.method}`, "POST로 호출하세요."),
      405
    );
    return;
  }

  const secret = process.env.INGEST_SECRET;
  const provided = req.headers["x-ingest-secret"];
  if (!secret || provided !== secret) {
    sendFail(
      res,
      new AppError(
        "INGEST_AUTH_FAILED",
        "인증에 실패했습니다.",
        "X-Ingest-Secret 헤더가 없거나 web/.env의 INGEST_SECRET과 일치하지 않음",
        "poller 스크립트의 INGEST_SECRET 값이 web/.env와 같은지 확인하세요."
      ),
      401
    );
    return;
  }

  const body = req.body as { articles?: ListingArticle[] };
  if (!Array.isArray(body?.articles)) {
    sendFail(
      res,
      new AppError("INGEST_INVALID_BODY", "요청 본문이 올바르지 않습니다.", "articles 배열이 없음", "{ articles: [...] } 형태로 보내세요."),
      400
    );
    return;
  }

  const invalid = body.articles.find(
    (a) =>
      typeof a.articleNo !== "string" ||
      typeof a.pyeongLabel !== "string" ||
      typeof a.priceManwon !== "number"
  );
  if (invalid) {
    sendFail(
      res,
      new AppError(
        "INGEST_INVALID_BODY",
        "매물 데이터 형식이 올바르지 않습니다.",
        "articleNo/pyeongLabel/priceManwon 필드 중 타입이 안 맞는 항목이 있음",
        "poller의 parse_article() 필드 매핑을 확인하세요."
      ),
      400
    );
    return;
  }

  const snapshot = await ingestListings(body.articles);
  sendOk(res, { collectedAt: snapshot.collectedAt, count: snapshot.articles.length });
}
