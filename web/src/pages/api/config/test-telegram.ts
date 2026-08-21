import type { NextApiRequest, NextApiResponse } from "next";
import { sendTelegramMessage } from "@/lib/telegram";
import { AppError, sendFail, sendOk } from "@/lib/apiError";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    sendFail(res, new AppError("TELEGRAM_SEND_FAILED", "POST만 지원합니다.", "", ""), 405);
    return;
  }
  const body = req.body as { chatId?: string } | undefined;
  const ok = await sendTelegramMessage(
    "✅ 그라시움워치 테스트 알림입니다. 이 메시지가 보이면 연동이 정상입니다.",
    body?.chatId || null
  );
  if (!ok) {
    sendFail(
      res,
      new AppError(
        "TELEGRAM_SEND_FAILED",
        "텔레그램 테스트 메시지 전송에 실패했습니다.",
        "TELEGRAM_BOT_TOKEN/TELEGRAM_CHAT_ID 미설정이거나 봇 API 오류 — 서버 로그 확인 필요",
        "web/.env 값 확인, 혹은 텔레그램에서 해당 봇에게 먼저 /start를 보냈는지 확인하세요."
      ),
      500
    );
    return;
  }
  sendOk(res, { sent: true });
}
