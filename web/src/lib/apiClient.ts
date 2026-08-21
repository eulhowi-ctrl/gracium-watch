import type { ErrorDetail } from "./apiError";

export interface Envelope<T> {
  status: "success" | "fail";
  data?: T;
  error?: ErrorDetail;
}

export async function apiFetch<T>(url: string, init?: RequestInit): Promise<Envelope<T>> {
  try {
    const res = await fetch(url, init);
    const json = (await res.json()) as Envelope<T>;
    return json;
  } catch (err) {
    return {
      status: "fail",
      error: {
        code: "MOLIT_API_ERROR",
        message: "서버에 연결할 수 없습니다.",
        reason: err instanceof Error ? err.message : String(err),
        suggestion: "네트워크 연결을 확인하고 새로고침해주세요.",
      },
    };
  }
}
