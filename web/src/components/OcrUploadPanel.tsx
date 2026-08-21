import { useRef, useState } from "react";
import { apiFetch } from "@/lib/apiClient";
import type { ErrorDetail } from "@/lib/apiError";
import type { OcrCandidate } from "@/lib/ocrParse";
import ErrorCard from "./ErrorCard";

interface OcrUploadResponse {
  rawText: string;
  candidates: OcrCandidate[];
}

interface Row {
  pyeongLabel: string;
  priceManwon: string; // 입력 편의를 위해 문자열로 관리, 저장 시 숫자 변환
}

export default function OcrUploadPanel({ onSaved }: { onSaved: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [rawText, setRawText] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState<ErrorDetail | null>(null);
  const [showRaw, setShowRaw] = useState(false);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  const saveEntries = async (entries: { pyeongLabel: string; priceManwon: number }[]) => {
    setSaving(true);
    setError(null);
    try {
      const res = await apiFetch("/api/listings/manual", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entries }),
      });
      if (res.status !== "success") {
        setError(res.error ?? null);
        return false;
      }
      onSaved();
      return true;
    } finally {
      setSaving(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    setSavedMessage(null);
    try {
      const formData = new FormData();
      formData.append("image", file);
      const res = await apiFetch<OcrUploadResponse>("/api/listings/ocr-upload", {
        method: "POST",
        body: formData,
      });
      if (res.status !== "success" || !res.data) {
        setError(res.error ?? null);
        return;
      }
      setRawText(res.data.rawText);
      const newRows = res.data.candidates.map((c) => ({
        pyeongLabel: c.pyeongLabel,
        priceManwon: String(c.priceManwon),
      }));
      setRows(newRows);

      // 인식된 값이 있으면 바로 저장한다 — 사람이 할 일은 "찍어서 올리기"뿐,
      // 그 다음은 전부 자동으로 끝난다. 인식이 안 됐을 때만 수동 보정 UI를 보여준다.
      if (newRows.length > 0) {
        const entries = newRows.map((r) => ({ pyeongLabel: r.pyeongLabel, priceManwon: Number(r.priceManwon) }));
        const ok = await saveEntries(entries);
        if (ok) {
          setSavedMessage(
            `저장 완료: ${entries.map((e) => `${e.pyeongLabel} ${e.priceManwon.toLocaleString()}만원`).join(", ")}`
          );
        }
      }
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const updateRow = (i: number, field: keyof Row, value: string) => {
    setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, [field]: value } : r)));
  };

  const removeRow = (i: number) => setRows((prev) => prev.filter((_, idx) => idx !== i));
  const addRow = () => setRows((prev) => [...prev, { pyeongLabel: "", priceManwon: "" }]);

  const handleResave = async () => {
    const entries = rows
      .map((r) => ({ pyeongLabel: r.pyeongLabel.trim(), priceManwon: Number(r.priceManwon) }))
      .filter((r) => r.pyeongLabel && r.priceManwon > 0);
    if (entries.length === 0) {
      setSavedMessage(null);
      return;
    }
    const ok = await saveEntries(entries);
    if (ok) setSavedMessage("수정한 값으로 다시 저장했습니다.");
  };

  return (
    <div className="form-card" style={{ marginBottom: 16 }}>
      <div className="form-row">
        <label>네이버 부동산 앱 스크린샷으로 호가 기록하기</label>
        <input ref={fileRef} type="file" accept="image/*" onChange={handleFileChange} disabled={uploading} />
      </div>
      {uploading && <div style={{ fontSize: 12.5, color: "var(--text-sub)" }}>인식하고 저장하는 중…</div>}
      {error && <ErrorCard error={error} />}
      {savedMessage && (
        <div style={{ fontSize: 12.5, color: "var(--naver-green-dark)", marginBottom: 8 }}>✅ {savedMessage}</div>
      )}

      {rows.length === 0 && rawText !== null && (
        <div style={{ fontSize: 12.5, color: "var(--text-sub)", margin: "8px 0" }}>
          인식된 가격 정보가 없습니다. 아래 원본 텍스트를 보고 직접 입력해주세요.
        </div>
      )}

      {(rows.length > 0 || rawText !== null) && (
        <>
          {rows.length === 0 && (
            <button className="btn-secondary" onClick={addRow} style={{ marginBottom: 8 }}>
              직접 입력하기
            </button>
          )}
          {rows.map((r, i) => (
            <div key={i} style={{ display: "flex", gap: 6, marginBottom: 6, alignItems: "center" }}>
              <input
                value={r.pyeongLabel}
                onChange={(e) => updateRow(i, "pyeongLabel", e.target.value)}
                placeholder="평형 (예: 84A)"
                style={{ flex: 1 }}
              />
              <input
                type="number"
                value={r.priceManwon}
                onChange={(e) => updateRow(i, "priceManwon", e.target.value)}
                placeholder="만원"
                style={{ flex: 1 }}
              />
              <button className="btn-danger-text" onClick={() => removeRow(i)}>
                삭제
              </button>
            </div>
          ))}
          {rows.length > 0 && (
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <button className="btn-secondary" onClick={addRow}>
                행 추가
              </button>
              <button className="btn-primary" onClick={handleResave} disabled={saving} style={{ flex: 1 }}>
                {saving ? "저장 중…" : "수정한 값으로 다시 저장"}
              </button>
            </div>
          )}
          <button
            className="btn-secondary"
            style={{ marginTop: 8, fontSize: 11 }}
            onClick={() => setShowRaw((v) => !v)}
          >
            {showRaw ? "원본 OCR 텍스트 숨기기" : "원본 OCR 텍스트 보기"}
          </button>
          {showRaw && (
            <pre
              style={{
                whiteSpace: "pre-wrap",
                fontSize: 11,
                background: "var(--bg)",
                padding: 8,
                borderRadius: 8,
                marginTop: 6,
              }}
            >
              {rawText}
            </pre>
          )}
        </>
      )}
    </div>
  );
}
