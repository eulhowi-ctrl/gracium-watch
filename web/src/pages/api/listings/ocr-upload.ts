import type { NextApiRequest, NextApiResponse } from "next";
import formidable from "formidable";
import fs from "fs";
import { ocrImageToText } from "@/lib/ocr";
import { parseOcrText } from "@/lib/ocrParse";
import { AppError, sendFail, sendOk } from "@/lib/apiError";

export const config = {
  api: { bodyParser: false },
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    sendFail(res, new AppError("INGEST_INVALID_BODY", "POST만 지원합니다.", "", ""), 405);
    return;
  }

  const form = formidable({ maxFileSize: 15 * 1024 * 1024 });
  let filepath: string | undefined;

  try {
    const [, files] = await form.parse(req);
    const file = Array.isArray(files.image) ? files.image[0] : files.image;
    if (!file) {
      sendFail(
        res,
        new AppError("INGEST_INVALID_BODY", "이미지 파일이 없습니다.", "multipart 필드명은 'image'여야 함", ""),
        400
      );
      return;
    }
    filepath = file.filepath;

    const rawText = await ocrImageToText(filepath);
    const candidates = parseOcrText(rawText);

    sendOk(res, { rawText, candidates });
  } catch (err) {
    sendFail(
      res,
      new AppError(
        "INGEST_INVALID_BODY",
        "이미지 OCR 처리에 실패했습니다.",
        err instanceof Error ? err.message : String(err),
        "이미지 형식(jpg/png)을 확인하거나 다시 시도해주세요."
      ),
      500
    );
  } finally {
    if (filepath) fs.unlink(filepath, () => undefined);
  }
}
