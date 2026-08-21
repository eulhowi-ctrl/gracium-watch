import type { NextApiResponse } from "next";

// "허위 데이터 미출력" 원칙: 실패했으면 반드시 이 포맷으로만 응답하고, 프론트는
// status==="fail"일 때 데이터 영역을 절대 보여주지 않는다 (캐시/추정값 대체 금지).
export type ErrorCode =
  | "MOLIT_KEY_MISSING"
  | "MOLIT_API_LIMIT"
  | "MOLIT_KEY_INVALID"
  | "MOLIT_API_ERROR"
  | "INGEST_AUTH_FAILED"
  | "INGEST_INVALID_BODY"
  | "TARGET_INVALID_INPUT"
  | "TELEGRAM_SEND_FAILED";

export interface ErrorDetail {
  code: ErrorCode;
  message: string;
  reason: string;
  suggestion: string;
}

export class AppError extends Error {
  code: ErrorCode;
  reason: string;
  suggestion: string;

  constructor(code: ErrorCode, message: string, reason: string, suggestion: string) {
    super(message);
    this.code = code;
    this.reason = reason;
    this.suggestion = suggestion;
  }

  toDetail(): ErrorDetail {
    return { code: this.code, message: this.message, reason: this.reason, suggestion: this.suggestion };
  }
}

export function sendOk<T>(res: NextApiResponse, data: T, statusCode = 200) {
  res.status(statusCode).json({ status: "success", data });
}

export function sendFail(res: NextApiResponse, err: unknown, statusCode = 500) {
  if (err instanceof AppError) {
    res.status(statusCode).json({ status: "fail", error: err.toDetail() });
    return;
  }
  const message = err instanceof Error ? err.message : String(err);
  res.status(statusCode).json({
    status: "fail",
    error: {
      code: "MOLIT_API_ERROR",
      message: "요청 처리 중 알 수 없는 오류가 발생했습니다.",
      reason: message,
      suggestion: "잠시 후 다시 시도해주세요. 반복되면 로그를 확인해야 합니다.",
    },
  });
}

// data.go.kr 공통 OpenAPI 에러코드 (여러 공공데이터 API에서 공통으로 쓰는 표준 코드).
// '03'(NODATA)는 실패가 아니라 "조회 성공 + 결과 0건"이므로 별도 처리한다(에러로 취급하지 않음).
export function molitErrorFromResultCode(resultCode: string, resultMsg: string): AppError {
  const quota = new Set(["22"]);
  const authIssue = new Set(["20", "21", "30", "31", "32", "33"]);

  if (quota.has(resultCode)) {
    return new AppError(
      "MOLIT_API_LIMIT",
      "오늘의 국토부 실거래가 조회 한도를 소진했습니다.",
      `resultCode=${resultCode} (${resultMsg}) — data.go.kr 일일 호출 한도 초과`,
      "내일 다시 시도하거나 data.go.kr에서 활용 신청 트래픽을 늘려주세요."
    );
  }
  if (authIssue.has(resultCode)) {
    return new AppError(
      "MOLIT_KEY_INVALID",
      "국토교통부 실거래가 API 인증에 실패했습니다.",
      `resultCode=${resultCode} (${resultMsg}) — 서비스키가 잘못됐거나 만료/미승인 상태`,
      "web/.env의 MOLIT_SERVICE_KEY가 data.go.kr 마이페이지의 값과 일치하는지 확인하세요."
    );
  }
  return new AppError(
    "MOLIT_API_ERROR",
    "국토교통부 API 호출에 실패했습니다.",
    `resultCode=${resultCode} (${resultMsg})`,
    "잠시 후 다시 시도해주세요."
  );
}
