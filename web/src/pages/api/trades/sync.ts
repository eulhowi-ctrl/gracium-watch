import type { NextApiRequest, NextApiResponse } from "next";
import { syncTrades } from "@/lib/tradesStore";
import { sendFail, sendOk } from "@/lib/apiError";

// scheduler.ts(주기 실행)와, UI의 "지금 새로고침" 버튼(수동 트리거) 양쪽에서 호출됨.
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    res.status(405).json({ status: "fail", error: { code: "MOLIT_API_ERROR", message: "POST만 지원", reason: "", suggestion: "" } });
    return;
  }
  try {
    const result = await syncTrades();
    sendOk(res, result);
  } catch (err) {
    sendFail(res, err);
  }
}
