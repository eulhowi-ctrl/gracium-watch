export function formatManwon(v: number): string {
  const eok = Math.floor(v / 10000);
  const rest = v % 10000;
  if (eok <= 0) return `${v.toLocaleString()}만`;
  return rest > 0 ? `${eok}억 ${rest.toLocaleString()}` : `${eok}억`;
}

export function formatRelativeTime(iso: string | null): string {
  if (!iso) return "기록 없음";
  const diffMs = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diffMs / 60000);
  if (min < 1) return "방금 전";
  if (min < 60) return `${min}분 전`;
  const hour = Math.floor(min / 60);
  if (hour < 24) return `${hour}시간 전`;
  return `${Math.floor(hour / 24)}일 전`;
}
