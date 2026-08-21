import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatManwon } from "@/lib/format";

export interface ChartPoint {
  label: string; // x축에 보일 짧은 날짜/시간 문자열
  price: number; // 만원
}

export default function PriceHistoryChart({ points }: { points: ChartPoint[] }) {
  if (points.length < 2) {
    return (
      <div className="empty-state" style={{ padding: "20px 0" }}>
        추이를 그리기엔 데이터가 아직 부족합니다 (2개 이상 필요).
      </div>
    );
  }

  return (
    <div style={{ width: "100%", height: 180 }}>
      <ResponsiveContainer>
        <LineChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#767676" }} minTickGap={20} />
          <YAxis
            tick={{ fontSize: 10, fill: "#767676" }}
            width={44}
            tickFormatter={(v: number) => formatManwon(v)}
            domain={["auto", "auto"]}
          />
          <Tooltip
            formatter={(value) => [formatManwon(Number(value)), "가격"]}
            labelStyle={{ fontSize: 11 }}
            contentStyle={{ fontSize: 12 }}
          />
          <Line type="monotone" dataKey="price" stroke="#03c75a" strokeWidth={2} dot={{ r: 2 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
