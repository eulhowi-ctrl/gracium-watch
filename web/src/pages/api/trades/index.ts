import type { NextApiRequest, NextApiResponse } from "next";
import { listTrades, lowestActiveTradeByPyeong } from "@/lib/tradesStore";
import { sendOk } from "@/lib/apiError";

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET") {
    res.status(405).json({ status: "fail", error: { code: "MOLIT_API_ERROR", message: "GET만 지원", reason: "", suggestion: "" } });
    return;
  }
  const trades = listTrades().sort((a, b) => (a.dealDate < b.dealDate ? 1 : -1));
  sendOk(res, {
    trades,
    lowestByPyeong: lowestActiveTradeByPyeong(),
  });
}
