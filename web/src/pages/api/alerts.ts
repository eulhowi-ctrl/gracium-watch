import type { NextApiRequest, NextApiResponse } from "next";
import { listAlerts } from "@/lib/targets";
import { sendOk } from "@/lib/apiError";

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET") {
    res.status(405).json({ status: "fail", error: { code: "TARGET_INVALID_INPUT", message: "GET만 지원", reason: "", suggestion: "" } });
    return;
  }
  sendOk(res, { alerts: listAlerts() });
}
