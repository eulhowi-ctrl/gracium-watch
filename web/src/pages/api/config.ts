import type { NextApiRequest, NextApiResponse } from "next";
import { getConfig, setAlertsEnabled } from "@/lib/config";
import { AppError, sendFail, sendOk } from "@/lib/apiError";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === "GET") {
    sendOk(res, {
      ...getConfig(),
      molitPollIntervalMin: Number(process.env.MOLIT_POLL_INTERVAL_MIN || "60"),
      telegramConfigured: Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID),
      molitKeyConfigured: Boolean(process.env.MOLIT_SERVICE_KEY),
    });
    return;
  }

  if (req.method === "PATCH") {
    const body = req.body as { alertsEnabled?: boolean };
    if (typeof body.alertsEnabled !== "boolean") {
      sendFail(
        res,
        new AppError("TARGET_INVALID_INPUT", "alertsEnabled 값이 필요합니다.", "body.alertsEnabled가 boolean이 아님", ""),
        400
      );
      return;
    }
    const config = await setAlertsEnabled(body.alertsEnabled);
    sendOk(res, config);
    return;
  }

  sendFail(res, new AppError("TARGET_INVALID_INPUT", "GET/PATCH만 지원합니다.", `실제 method=${req.method}`, ""), 405);
}
