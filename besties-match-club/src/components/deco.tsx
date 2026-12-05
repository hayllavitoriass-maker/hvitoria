// Elementos gráficos desenhados à mão (SVG) — corações, brilhos, laços, beijinhos, rabiscos e pulseiras.
import type { CSSProperties, SVGProps } from "react";

type P = SVGProps<SVGSVGElement> & { size?: number; color?: string };

export function Heart({ size = 24, color = "#EB76AD", ...p }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden {...p}>
      <path d="M16.2 27.6c-.4 0-7.9-5.3-10.8-9.6C2.6 13.9 3.7 8.4 8 6.9c3.3-1.1 6.2.8 8 3.6 1.9-3 4.9-4.8 8.2-3.5 4.1 1.6 5 6.8 2.3 10.9-2.8 4.3-9.9 9.7-10.3 9.7z"
        fill={color} stroke="#3B2440" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M9.2 10.6c-1.3.6-2 1.9-1.9 3.3" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" opacity=".85" />
    </svg>
  );
}

export function HeartOutline({ size = 24, color = "#EB76AD", ...p }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden {...p}>
      <path d="M16 26.5C10 22.4 4.6 17.8 4.9 12.4 5.1 8.6 8.3 6.4 11.4 7.3c2 .6 3.6 2.4 4.6 4.2.9-1.9 2.7-3.9 5-4.4 3.3-.7 6.3 1.9 6.1 5.5-.3 5.4-6.4 10.1-11.1 13.9"
        fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Sparkle({ size = 20, color = "#A991D4", ...p }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden {...p}>
      <path d="M12 1.5c.6 4.8 2.7 8.4 9.8 10.5-7.1 2.1-9.2 5.7-9.8 10.5-.6-4.8-2.7-8.4-9.8-10.5C9.3 9.9 11.4 6.3 12 1.5z" fill={color} />
    </svg>
  );
}

export function Star({ size = 22, color = "#F2C94C", ...p }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden {...p}>
      <path d="M16 3.5l3.6 8 8.7.9-6.5 5.9 1.9 8.6L16 22.5l-7.7 4.4 1.9-8.6-6.5-5.9 8.7-.9z" fill={color} stroke="#3B2440" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

export function Bow({ size = 40, color = "#EB76AD", ...p }: P) {
  return (
    <svg width={size} height={size * 0.75} viewBox="0 0 64 48" aria-hidden {...p}>
      <g stroke="#3B2440" strokeWidth="2" strokeLinejoin="round" fill={color}>
        <path d="M31 21C24 9 12 3 6 8s0 17 9 19c6 1.3 12-2 16-6z" />
        <path d="M33 21C40 9 52 3 58 8s0 17-9 19c-6 1.3-12-2-16-6z" />
        <path d="M29 24l-9 20 7-3 3 6 3-21zM35 24l9 20-7-3-3 6-3-21z" />
        <ellipse cx="32" cy="22" rx="5" ry="6" />
      </g>
      <path d="M12 12c2-2 6-2 9 1" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".7" />
    </svg>
  );
}

export function Lips({ size = 34, color = "#D43C60", ...p }: P) {
  return (
    <svg width={size} height={size * 0.62} viewBox="0 0 64 40" aria-hidden {...p}>
      <path d="M3 20C10 9 18 4 25 7c3 1.3 5 3 7 3s4-1.7 7-3c7-3 15 2 22 13-8 12-18 17-29 17S11 32 3 20z" fill={color} opacity=".92" />
      <path d="M6 20c8 2 17 3 26 3s18-1 26-3" stroke="#8e1f3d" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M18 12c3-1 6 0 8 1" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".6" />
    </svg>
  );
}

export function Squiggle({ width = 120, color = "#EB76AD", ...p }: SVGProps<SVGSVGElement> & { width?: number; color?: string }) {
  return (
    <svg width={width} height={14} viewBox="0 0 120 14" aria-hidden {...p}>
      <path d="M2 8c8-8 12 6 20 0s12-8 20 0 12 6 20 0 12-8 20 0 12 6 20 0 10-7 16-2" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Underline({ color = "#EB76AD", className }: { color?: string; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 200 16" preserveAspectRatio="none" aria-hidden style={{ width: "100%", height: 12 }}>
      <path d="M3 11C40 4 120 2 197 8" stroke={color} strokeWidth="5" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function Envelope({ size = 120, color = "#F9D4E5", ...p }: P) {
  return (
    <svg width={size} height={size * 0.7} viewBox="0 0 120 84" aria-hidden {...p}>
      <rect x="3" y="3" width="114" height="78" rx="8" fill={color} stroke="#3B2440" strokeWidth="2.4" />
      <path d="M5 8l55 40 55-40" fill="none" stroke="#3B2440" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M5 78l40-34M115 78L75 44" stroke="#3B2440" strokeWidth="2" opacity=".5" />
      <g transform="translate(60 48)"><Heart size={26} x={-13} y={-13} color="#D43C60" /></g>
    </svg>
  );
}

export function Lock({ size = 28, color = "#F2C94C", ...p }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden {...p}>
      <path d="M10 14v-4a6 6 0 0112 0v4" fill="none" stroke="#3B2440" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M6 14h20v13a2 2 0 01-2 2H8a2 2 0 01-2-2z" fill={color} stroke="#3B2440" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M16 18.5c1.6-2.4 4.6-.6 3 1.8-.8 1.2-3 2.8-3 2.8s-2.2-1.6-3-2.8c-1.6-2.4 1.4-4.2 3-1.8z" fill="#D43C60" />
    </svg>
  );
}

/** Pulseira da amizade com miçangas de letras. */
export function Bracelet({ word, colors = ["#F9D4E5", "#D6C2F3", "#FFF1B8", "#CDE7FA"], className, style }: {
  word: string; colors?: string[]; className?: string; style?: CSSProperties;
}) {
  const letters = word.toUpperCase().slice(0, 14).split("");
  const beads = [...letters.map((l) => ({ l })), { l: "♡" }];
  return (
    <div className={`flex items-center ${className ?? ""}`} style={style} aria-label={`pulseira: ${word}`} role="img">
      <span className="h-[3px] w-5 rounded-full bg-ink/60" />
      {beads.map((b, i) => (
        <span key={i} className="-mx-[1px] grid place-items-center rounded-[7px] border-[1.5px] border-ink/80 text-[11px] font-black text-ink"
          style={{ width: 22, height: 22, background: b.l === "♡" ? "#EB76AD" : colors[i % colors.length], color: b.l === "♡" ? "#fff" : undefined,
                   rotate: `${(i % 3 - 1) * 4}deg`, fontFamily: "var(--font-body)" }}>
          {b.l}
        </span>
      ))}
      <span className="h-[3px] w-5 rounded-full bg-ink/60" />
    </div>
  );
}

/** Espalha corações e brilhos decorativos em posições fixas (sem aleatoriedade entre renders). */
export function ScatterDeco({ className = "" }: { className?: string }) {
  const items: { t: "h" | "s" | "st"; x: string; y: string; s: number; r: number; c?: string; d: number }[] = [
    { t: "s", x: "6%", y: "12%", s: 18, r: 0, d: 0 },
    { t: "h", x: "88%", y: "8%", s: 22, r: 12, d: 1.2 },
    { t: "st", x: "92%", y: "48%", s: 18, r: -10, d: .6 },
    { t: "s", x: "4%", y: "62%", s: 14, r: 0, c: "#EB76AD", d: 2 },
    { t: "h", x: "10%", y: "88%", s: 16, r: -14, c: "#D6C2F3", d: 1.6 },
    { t: "s", x: "84%", y: "86%", s: 20, r: 0, c: "#F2C94C", d: .3 },
  ];
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      {items.map((it, i) => (
        <span key={i} className="absolute animate-twinkle" style={{ left: it.x, top: it.y, animationDelay: `${it.d}s`, rotate: `${it.r}deg` }}>
          {it.t === "h" ? <Heart size={it.s} color={it.c} /> : it.t === "st" ? <Star size={it.s} /> : <Sparkle size={it.s} color={it.c} />}
        </span>
      ))}
    </div>
  );
}
