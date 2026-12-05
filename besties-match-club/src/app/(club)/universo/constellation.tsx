"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { fmtPct } from "@/lib/scoring";
import { mediaUrl } from "@/lib/types";
import { Avatar } from "@/components/avatar";
import { Heart, Sparkle } from "@/components/deco";
import { usePrefs } from "@/components/providers";

export interface UniverseNode { id: string; slug: string; display_name: string; emoji: string; color: string; avatar_path: string | null }
export interface UniversePair {
  a: string; b: string; final: number | null; affinity: number | null; definitive: boolean; mutual: boolean;
  aKnowsB: number | null; bKnowsA: number | null; shared: { prompt: string; answer: string }[];
}

const W = 400, H = 400, R = 140, NODE = 30;

// estrelinhas de fundo determinísticas
const BG = Array.from({ length: 46 }, (_, i) => ({
  x: (i * 97.3) % W, y: (i * 61.7 + 23) % H, r: .6 + ((i * 7) % 5) * .35, d: (i % 7) * .45,
}));

export function Constellation({ nodes, pairs, meId, roundNumber }: { nodes: UniverseNode[]; pairs: UniversePair[] | null; meId: string; roundNumber: number | null }) {
  const reduce = useReducedMotion();
  const { sfx } = usePrefs();
  const [sel, setSel] = useState<string | null>(null);         // `${a}:${b}`
  const [focus, setFocus] = useState<string | null>(null);     // member id

  const pos = useMemo(() => {
    const n = nodes.length;
    return new Map(nodes.map((m, i) => {
      const ang = -Math.PI / 2 + (i * 2 * Math.PI) / n;
      return [m.id, { x: W / 2 + R * Math.cos(ang), y: H / 2 + R * Math.sin(ang) }];
    }));
  }, [nodes]);

  const lines: UniversePair[] = useMemo(() => {
    if (pairs) return pairs;
    const out: UniversePair[] = [];
    for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
      out.push({ a: nodes[i].id, b: nodes[j].id, final: null, affinity: null, definitive: false, mutual: false, aKnowsB: null, bKnowsA: null, shared: [] });
    }
    return out;
  }, [pairs, nodes]);

  const byId = new Map(nodes.map((m) => [m.id, m]));
  const selected = sel ? lines.find((l) => `${l.a}:${l.b}` === sel) ?? null : null;
  const live = !!pairs;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.3fr_1fr]">
      <div className="relative overflow-hidden rounded-[28px] shadow-[var(--shadow-lift)]"
        style={{ background: "radial-gradient(circle at 50% 45%, #5B3F8C 0%, #3B2440 55%, #24142B 100%)" }}>
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="group" aria-label="Constelação da amizade">
          <defs>
            <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.2" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
            <linearGradient id="lineGrad" x1="0" x2="1"><stop offset="0" stopColor="#F9D4E5" /><stop offset="1" stopColor="#D6C2F3" /></linearGradient>
            {nodes.map((m) => (
              <clipPath key={m.id} id={`clip-${m.id}`}><circle cx={pos.get(m.id)!.x} cy={pos.get(m.id)!.y} r={NODE - 3} /></clipPath>
            ))}
          </defs>

          {BG.map((s, i) => (
            <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#fff" opacity={.55}>
              {!reduce && <animate attributeName="opacity" values=".15;.9;.15" dur={`${2.6 + s.d}s`} begin={`${s.d}s`} repeatCount="indefinite" />}
            </circle>
          ))}

          {lines.map((l, i) => {
            const p1 = pos.get(l.a)!, p2 = pos.get(l.b)!;
            const v = live ? (l.final ?? 0) / 100 : .35;
            const dim = focus && l.a !== focus && l.b !== focus;
            const isSel = sel === `${l.a}:${l.b}`;
            const opacity = dim ? .12 : Math.max(.28, v);
            const width = live ? 1 + v * 4.5 : 1.5;
            const label = live
              ? `${byId.get(l.a)?.display_name} e ${byId.get(l.b)?.display_name}: ${fmtPct(l.final)}${l.definitive ? "" : ", provisório"}`
              : `${byId.get(l.a)?.display_name} e ${byId.get(l.b)?.display_name}`;
            return (
              <g key={`${l.a}${l.b}`}>
                <motion.line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={l.mutual ? "#F9D4E5" : "url(#lineGrad)"} strokeLinecap="round"
                  strokeWidth={isSel ? width + 2 : width} strokeDasharray={live && !l.definitive ? "5 6" : undefined}
                  filter={live && v > .6 ? "url(#glow)" : undefined}
                  initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity }} transition={{ duration: reduce ? 0 : 1.2, delay: reduce ? 0 : .2 + i * .08 }} />
                {live && (
                  <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="transparent" strokeWidth={18} role="button" tabIndex={0} aria-label={label}
                    className="cursor-pointer outline-none focus-visible:[stroke:rgba(255,255,255,.28)]"
                    onClick={() => { setSel(`${l.a}:${l.b}`); sfx("select"); }}
                    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSel(`${l.a}:${l.b}`); sfx("select"); } }} />
                )}
                {live && isSel && (
                  <text x={(p1.x + p2.x) / 2} y={(p1.y + p2.y) / 2 - 6} textAnchor="middle" fill="#fff" fontSize="13" fontWeight={800}>{fmtPct(l.final)}</text>
                )}
              </g>
            );
          })}

          {nodes.map((m, i) => {
            const p = pos.get(m.id)!;
            const url = mediaUrl(m.avatar_path);
            const active = focus === m.id;
            return (
              <g key={m.id} role="button" tabIndex={0} aria-label={`${m.display_name}${active ? ", conexões destacadas" : ""}`} aria-pressed={active}
                className="cursor-pointer outline-none focus-visible:[filter:drop-shadow(0_0_6px_#fff)]"
                onClick={() => { setFocus(active ? null : m.id); sfx("pop"); }}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setFocus(active ? null : m.id); } }}>
                <circle cx={p.x} cy={p.y} r={NODE + 9} fill={m.color} opacity={active ? .55 : .28} filter="url(#glow)">
                  {!reduce && <animate attributeName="r" values={`${NODE + 6};${NODE + 11};${NODE + 6}`} dur="3.4s" begin={`${i * .5}s`} repeatCount="indefinite" />}
                </circle>
                <circle cx={p.x} cy={p.y} r={NODE} fill="#fff" stroke={m.color} strokeWidth={active ? 4 : 3} />
                {url ? (
                  <image href={url} x={p.x - NODE + 3} y={p.y - NODE + 3} width={(NODE - 3) * 2} height={(NODE - 3) * 2} clipPath={`url(#clip-${m.id})`} preserveAspectRatio="xMidYMid slice" />
                ) : (
                  <text x={p.x} y={p.y + 9} textAnchor="middle" fontSize="26">{m.emoji}</text>
                )}
                <text x={p.x} y={p.y + NODE + 20} textAnchor="middle" fill="#fff" fontSize="15" fontFamily="var(--font-caveat)" fontWeight={700}>
                  {m.display_name}{m.id === meId ? " ♡" : ""}
                </text>
              </g>
            );
          })}
        </svg>

        {!live && (
          <p className="font-hand absolute inset-x-0 bottom-4 text-center text-2xl text-white/85">as conexões acendem quando os resultados saírem ✨</p>
        )}
        {live && (
          <div className="absolute left-3 top-3 flex flex-wrap gap-2 text-[11px] font-bold text-white/80">
            <span className="rounded-full bg-white/10 px-2.5 py-1 backdrop-blur">— definitivo</span>
            <span className="rounded-full bg-white/10 px-2.5 py-1 backdrop-blur">- - provisório</span>
            {roundNumber && <span className="rounded-full bg-white/10 px-2.5 py-1 backdrop-blur">Rodada {roundNumber}</span>}
          </div>
        )}
      </div>

      <div className="min-h-[220px]">
        <AnimatePresence mode="wait">
          {selected ? (
            <PairCard key={sel} p={selected} a={byId.get(selected.a)!} b={byId.get(selected.b)!} onClose={() => setSel(null)} roundNumber={roundNumber} />
          ) : (
            <motion.div key="hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="paper paper-grid p-6 text-center">
              <Sparkle size={28} className="mx-auto animate-twinkle" />
              <p className="font-display mt-2 text-2xl text-cherry">{live ? "Escolha uma conexão" : "Céu em formação"}</p>
              <p className="mt-2 text-sm text-ink-soft">
                {live ? "Toque em uma linha para abrir a cartinha da dupla, ou em uma estrela para destacar as conexões dela."
                  : "As linhas ganham brilho e espessura de acordo com a compatibilidade de cada dupla. Ninguém fica de fora do nosso céu."}
              </p>
              {focus && <button className="btn btn-soft btn-sm mt-4" onClick={() => setFocus(null)}>Mostrar todas as conexões</button>}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function PairCard({ p, a, b, onClose, roundNumber }: { p: UniversePair; a: UniverseNode; b: UniverseNode; onClose: () => void; roundNumber: number | null }) {
  return (
    <motion.div className="paper relative p-5" initial={{ opacity: 0, y: 24, rotate: -2, scale: .96 }} animate={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
      exit={{ opacity: 0, y: 12, scale: .97 }} transition={{ type: "spring", stiffness: 260, damping: 22 }} role="dialog" aria-label={`${a.display_name} e ${b.display_name}`}>
      <span className="tape" />
      <button onClick={onClose} className="btn btn-ghost btn-sm absolute right-2 top-2" aria-label="Fechar">✕</button>
      <div className="flex items-center justify-center gap-1 pt-2">
        <Avatar m={a} size={56} /><Heart size={26} className="-mx-1 z-10" /><Avatar m={b} size={56} />
      </div>
      <p className="font-display mt-3 text-center text-2xl">{a.display_name} + {b.display_name}</p>
      <p className="title-pop text-center text-5xl">{fmtPct(p.final)}</p>
      <div className="mt-1 flex justify-center gap-2">
        {p.mutual && <span className="chip">🫶 match recíproco</span>}
        {!p.definitive && <span className="chip chip-lilac">provisório</span>}
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
        <Stat label="afinidade" value={fmtPct(p.affinity)} />
        <Stat label={`${a.display_name} sabe`} value={fmtPct(p.aKnowsB)} />
        <Stat label={`${b.display_name} sabe`} value={fmtPct(p.bKnowsA)} />
      </dl>
      {p.shared.length > 0 && (
        <div className="mt-4">
          <p className="label">vocês combinam em</p>
          <ul className="space-y-1.5">
            {p.shared.map((s) => (
              <li key={s.prompt} className="rounded-xl bg-blush/50 px-3 py-2 text-sm"><span className="text-ink-soft">{s.prompt}</span> <b className="text-cherry">{s.answer}</b></li>
            ))}
          </ul>
        </div>
      )}
      <Link href={roundNumber ? `/resultados?rodada=${roundNumber}` : "/resultados"} className="btn btn-primary mt-4 w-full">Ver resultados completos</Link>
    </motion.div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-line bg-white px-1 py-2">
      <dt className="truncate text-[10px] font-bold uppercase tracking-wide text-ink-soft">{label}</dt>
      <dd className="font-display text-lg text-cherry">{value}</dd>
    </div>
  );
}
