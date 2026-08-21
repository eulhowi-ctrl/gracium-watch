import type { ErrorDetail } from "@/lib/apiError";

// "허위 데이터 미출력" 원칙: 에러가 나면 숫자/차트/리스트 없이 이 카드만 보여준다.
export default function ErrorCard({ error }: { error: ErrorDetail }) {
  return (
    <div
      className="form-card"
      style={{ borderColor: "var(--danger)", background: "#fff5f5" }}
    >
      <div style={{ fontWeight: 800, color: "var(--danger)", marginBottom: 4 }}>
        {error.message}
      </div>
      <div style={{ fontSize: 12.5, color: "var(--text-sub)", marginBottom: 6 }}>{error.reason}</div>
      <div style={{ fontSize: 12.5 }}>{error.suggestion}</div>
      <div style={{ fontSize: 11, color: "var(--text-sub)", marginTop: 8 }}>코드: {error.code}</div>
    </div>
  );
}
