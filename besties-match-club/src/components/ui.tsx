"use client";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { Sparkle, Underline } from "./deco";
import { IconBack } from "./icons";

export function PageTitle({ kicker, title, children, back }: { kicker?: string; title: ReactNode; children?: ReactNode; back?: string }) {
  return (
    <motion.header className="mb-6" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .4 }}>
      {back && (
        <Link href={back} className="mb-2 inline-flex items-center gap-1 text-sm font-semibold text-ink-soft"><IconBack width={18} height={18} /> voltar</Link>
      )}
      {kicker && <p className="kicker">{kicker}</p>}
      <h1 className="title-pop relative inline-block text-[2.5rem] sm:text-[3rem]">
        {title}
        <Sparkle size={18} className="absolute -right-6 -top-1 animate-twinkle" />
      </h1>
      <Underline className="-mt-1 max-w-[220px] opacity-70" color="var(--color-lilac)" />
      {children && <div className="mt-2 max-w-2xl text-ink-soft">{children}</div>}
    </motion.header>
  );
}

export function Bar({ value, color, height = 10, delay = 0, label }: { value: number | null; color?: string; height?: number; delay?: number; label?: string }) {
  const v = Math.max(0, Math.min(100, value ?? 0));
  return (
    <div className="progress-track" style={{ height }} role="progressbar" aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <motion.div className="progress-fill" style={color ? { background: color } : undefined}
        initial={{ width: 0 }} whileInView={{ width: `${v}%` }} viewport={{ once: true }} transition={{ duration: 1, delay, ease: [.22, 1, .36, 1] }} />
    </div>
  );
}

export function Countdown({ to, onDone }: { to: string; onDone?: () => void }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => { if (now != null && new Date(to).getTime() <= now) onDone?.(); }, [now, to, onDone]);
  if (now == null) return <span className="font-display text-2xl">…</span>;
  const ms = Math.max(0, new Date(to).getTime() - now);
  const d = Math.floor(ms / 86400000), h = Math.floor(ms / 3600000) % 24, m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60;
  const cell = (n: number, l: string) => (
    <span className="paper grid min-w-[60px] place-items-center px-2 py-2">
      <span className="font-display text-2xl text-cherry tabular-nums">{String(n).padStart(2, "0")}</span>
      <span className="text-[10px] font-bold uppercase tracking-wider text-ink-soft">{l}</span>
    </span>
  );
  return (
    <div className="flex gap-2" aria-live="off" aria-label="Contagem regressiva para a revelação">
      {d > 0 && cell(d, "dias")}{cell(h, "horas")}{cell(m, "min")}{cell(s, "seg")}
    </div>
  );
}

export function Empty({ emoji = "♡", title, children }: { emoji?: string; title: string; children?: ReactNode }) {
  return (
    <div className="paper paper-grid px-6 py-10 text-center">
      <p className="text-5xl" aria-hidden>{emoji}</p>
      <p className="font-display mt-3 text-2xl text-cherry">{title}</p>
      {children && <div className="mx-auto mt-2 max-w-md text-ink-soft">{children}</div>}
    </div>
  );
}

export function Card({ children, className = "", tape, tilt = 0 }: { children: ReactNode; className?: string; tape?: string | boolean; tilt?: number }) {
  return (
    <motion.section className={`paper p-5 ${className}`} style={{ rotate: `${tilt}deg` }}
      initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-40px" }} transition={{ duration: .45 }}>
      {tape && <span className="tape" style={typeof tape === "string" ? { ["--tape" as string]: tape } : undefined} />}
      {children}
    </motion.section>
  );
}

export function Provisional({ show = true }: { show?: boolean }) {
  if (!show) return null;
  return <span className="chip chip-lilac" title="Ainda faltam respostas para este resultado ficar definitivo">provisório</span>;
}
