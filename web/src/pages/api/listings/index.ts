import type { NextApiRequest, NextApiResponse } from "next";
import { allTimeLowestByPyeong, latestSnapshot, lowestByPyeong } from "@/lib/listingsStore";
import { sendOk } from "@/lib/apiError";

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET") {
    res.status(405).json({ status: "fail", error: { code: "INGEST_INVALID_BODY", message: "GET만 지원", reason: "", suggestion: "" } });
    return;
  }
  const snapshot = latestSnapshot();
  sendOk(res, {
    collectedAt: snapshot?.collectedAt ?? null,
    articles: snapshot?.articles ?? [],
    lowestByPyeong: snapshot ? lowestByPyeong(snapshot.articles) : {},
    allTimeLowestByPyeong: allTimeLowestByPyeong(),
  });
}
