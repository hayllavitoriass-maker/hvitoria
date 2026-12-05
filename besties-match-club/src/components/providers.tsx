"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { play, setSfxEnabled, startMusic, stopMusic, type Sfx } from "@/lib/sound";

interface Prefs { sounds: boolean; music: boolean; calm: boolean }
interface Ctx {
  prefs: Prefs;
  setPref: <K extends keyof Prefs>(k: K, v: Prefs[K]) => void;
  sfx: (s: Sfx) => void;
  toast: (text: string, opts?: { emoji?: string; tone?: "ok" | "error" | "info" }) => void;
  features: { music: boolean; sounds: boolean };
}
const PrefsCtx = createContext<Ctx | null>(null);
export const usePrefs = () => useContext(PrefsCtx)!;

const KEY = "bmc:prefs";

type Toast = { id: number; text: string; emoji?: string; tone?: "ok" | "error" | "info" };

export function Providers({ children, features }: { children: ReactNode; features?: { music?: boolean; sounds?: boolean } }) {
  const feat = { music: features?.music !== false, sounds: features?.sounds !== false };
  const [prefs, setPrefs] = useState<Prefs>({ sounds: true, music: false, calm: false });
  const [toasts, setToasts] = useState<Toast[]>([]);
  const seq = useRef(0);

  useEffect(() => {
    try { const raw = localStorage.getItem(KEY); if (raw) setPrefs((p) => ({ ...p, ...JSON.parse(raw), music: false })); } catch { /* */ }
  }, []);

  useEffect(() => {
    setSfxEnabled(prefs.sounds && feat.sounds);
    document.documentElement.dataset.calm = String(prefs.calm);
    if (prefs.music && feat.music) startMusic(); else stopMusic();
  }, [prefs, feat.sounds, feat.music]);

  const setPref = useCallback(<K extends keyof Prefs>(k: K, v: Prefs[K]) => {
    setPrefs((p) => {
      const next = { ...p, [k]: v };
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* */ }
      return next;
    });
  }, []);

  const toast = useCallback((text: string, opts?: { emoji?: string; tone?: Toast["tone"] }) => {
    const id = ++seq.current;
    setToasts((t) => [...t.slice(-2), { id, text, ...opts }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  const value = useMemo<Ctx>(() => ({ prefs, setPref, sfx: play, toast, features: feat }), [prefs, setPref, toast, feat.music, feat.sounds]); // eslint-disable-line

  return (
    <PrefsCtx.Provider value={value}>
      <MotionConfig reducedMotion={prefs.calm ? "always" : "user"}>
        {children}
        <div className="pointer-events-none fixed inset-x-0 z-[80] flex flex-col items-center gap-2 px-4" style={{ top: "calc(var(--safe-top) + 12px)" }} aria-live="polite">
          <AnimatePresence>
            {toasts.map((t) => (
              <motion.div key={t.id} layout initial={{ opacity: 0, y: -16, scale: .95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10, scale: .97 }}
                className="paper pointer-events-auto flex max-w-md items-center gap-3 px-4 py-3 text-sm font-semibold"
                style={{ borderColor: t.tone === "error" ? "#D43C60" : undefined }} role={t.tone === "error" ? "alert" : "status"}>
                <span className="text-xl" aria-hidden>{t.emoji ?? (t.tone === "error" ? "🙈" : "♡")}</span>
                <span>{t.text}</span>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </MotionConfig>
    </PrefsCtx.Provider>
  );
}

/** Mensagem amigável a partir de erros do Supabase/Postgres. */
export function errMsg(e: unknown): string {
  const m = (e as { message?: string })?.message ?? String(e);
  if (/JWT|session|not authenticated/i.test(m)) return "Sua sessão expirou. Entre de novo ♡";
  if (/Failed to fetch|NetworkError/i.test(m)) return "Sem conexão agora. Tente de novo em instantes.";
  if (/row-level security|permission denied|42501/i.test(m)) return "Você não tem permissão para isso.";
  return m.replace(/^.*?ERROR:\s*/, "");
}
