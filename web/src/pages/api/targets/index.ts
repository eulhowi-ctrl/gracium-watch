import type { NextApiRequest, NextApiResponse } from "next";
import { createTarget, listTargets } from "@/lib/targets";
import { AppError, sendFail, sendOk } from "@/lib/apiError";
import type { TargetDirection, TargetKind } from "@/lib/types";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === "GET") {
    sendOk(res, { targets: listTargets() });
    return;
  }

  if (req.method === "POST") {
    const body = req.body as {
      kind?: TargetKind;
      pyeongLabel?: string;
      direction?: TargetDirection;
      priceManwon?: number;
      telegramChatId?: string;
    };
    if (
      (body.kind !== "listing" && body.kind !== "trade") ||
      (body.direction !== "lte" && body.direction !== "gte") ||
      typeof body.priceManwon !== "number" ||
      body.priceManwon <= 0
    ) {
      sendFail(
        res,
        new AppError(
          "TARGET_INVALID_INPUT",
          "목표가 입력값이 올바르지 않습니다.",
          "kind(listing/trade)/direction(lte/gte)/priceManwon(양수) 중 하나가 잘못됨",
          "폼 입력값을 다시 확인하세요."
        ),
        400
      );
      return;
    }
    if (body.telegramChatId && !/^-?\d+$/.test(body.telegramChatId.trim())) {
      sendFail(
        res,
        new AppError(
          "TARGET_INVALID_INPUT",
          "Chat ID 형식이 올바르지 않습니다.",
          "telegramChatId가 숫자가 아님",
          "텔레그램 chat_id는 숫자입니다(그룹은 음수). @userinfobot으로 본인 chat_id를 확인하세요."
        ),
        400
      );
      return;
    }
    const target = await createTarget({
      kind: body.kind,
      pyeongLabel: body.pyeongLabel || "ALL",
      direction: body.direction,
      priceManwon: body.priceManwon,
      telegramChatId: body.telegramChatId || null,
    });
    sendOk(res, { target }, 201);
    return;
  }

  sendFail(
    res,
    new AppError("TARGET_INVALID_INPUT", "GET/POST만 지원합니다.", `실제 method=${req.method}`, ""),
    405
  );
}
