import type { MemberVM } from "./vm";

export interface HistoryData { rounds: { number: number; title: string }[]; series: { friend: MemberVM; values: (number | null)[] }[] }

/** Linha do tempo do match final com cada amiga, rodada a rodada (SVG puro). */
export function HistoryChart({ data }: { data: HistoryData }) {
  const W = 340, H = 190, L = 34, R = 14, T = 14, B = 30;
  const n = data.rounds.length;
  const x = (i: number) => L + (n === 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (n - 1));
  const y = (v: number) => T + (1 - v / 100) * (H - T - B);
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Evolução da compatibilidade com cada amiga por rodada">
        {[0, 25, 50, 75, 100].map((g) => (
          <g key={g}>
            <line x1={L} x2={W - R} y1={y(g)} y2={y(g)} stroke="#EED9E6" strokeDasharray={g % 50 ? "3 4" : undefined} />
            <text x={L - 6} y={y(g) + 4} textAnchor="end" fontSize="10" fill="#7A6380">{g}</text>
          </g>
        ))}
        {data.rounds.map((r, i) => (
          <text key={r.number} x={x(i)} y={H - 10} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#7A6380">R{r.number}</text>
        ))}
        {data.series.map((s) => {
          const pts = s.values.map((v, i) => (v == null ? null : [x(i), y(v)] as const));
          const segs: string[] = [];
          let cur = "";
          pts.forEach((p) => { if (!p) { if (cur) segs.push(cur); cur = ""; } else cur += `${cur ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)} `; });
          if (cur) segs.push(cur);
          return (
            <g key={s.friend.id}>
              {segs.map((d, k) => <path key={k} d={d} fill="none" stroke={s.friend.color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />)}
              {pts.map((p, i) => p && <circle key={i} cx={p[0]} cy={p[1]} r="4.5" fill="#fff" stroke={s.friend.color} strokeWidth="2.5" />)}
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-ink-soft">
        {data.series.map((s) => (
          <span key={s.friend.id} className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.friend.color }} /> {s.friend.display_name} {s.friend.emoji}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
