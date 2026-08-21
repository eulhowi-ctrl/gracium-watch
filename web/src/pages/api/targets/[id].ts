import type { NextApiRequest, NextApiResponse } from "next";
import { deleteTarget, setTargetEnabled } from "@/lib/targets";
import { AppError, sendFail, sendOk } from "@/lib/apiError";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const id = req.query.id as string;

  if (req.method === "DELETE") {
    await deleteTarget(id);
    sendOk(res, { deleted: true });
    return;
  }

  if (req.method === "PATCH") {
    const body = req.body as { enabled?: boolean };
    if (typeof body.enabled !== "boolean") {
      sendFail(
        res,
        new AppError("TARGET_INVALID_INPUT", "enabled 값이 필요합니다.", "body.enabled가 boolean이 아님", ""),
        400
      );
      return;
    }
    await setTargetEnabled(id, body.enabled);
    sendOk(res, { updated: true });
    return;
  }

  sendFail(
    res,
    new AppError("TARGET_INVALID_INPUT", "DELETE/PATCH만 지원합니다.", `실제 method=${req.method}`, ""),
    405
  );
}
