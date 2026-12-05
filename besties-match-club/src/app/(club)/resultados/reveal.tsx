"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { fmtPct } from "@/lib/scoring";
import { mediaUrl } from "@/lib/types";
import { Heart, Sparkle, Star } from "@/components/deco";
import { usePrefs } from "@/components/providers";
import { vibrate } from "@/lib/sound";
import { Confetti, FloatingHearts } from "./confetti";
import { DuoPolaroid } from "./duo";
import type { MatchVM, MemberVM } from "./vm";

type Phase = "intro" | "question" | "cards" | "count" | "reveal";

function MiniPolaroid({ m, size = 86 }: { m: MemberVM; size?: number }) {
  const url = mediaUrl(m.avatar_path);
  return (
    <div className="polaroid" style={{ padding: "6px 6px 22px", width: size + 12 }}>
      <div className="overflow-hidden rounded-[2px]" style={{ width: size, height: size, background: `color-mix(in srgb, ${m.color} 30%, #fff)` }}>
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="" className="h-full w-full object-cover" />
        ) : <div className="grid h-full w-full place-items-center" style={{ fontSize: size * 0.45 }}>{m.emoji}</div>}
      </div>
      <p className="font-hand mt-0.5 text-center text-lg leading-none text-ink">{m.display_name}</p>
    </div>
  );
}

/** Sequência cinematográfica de revelação do match. */
export function RevealSequence({ me, friends, tops, intro, question, onClose }: {
  me: MemberVM; friends: MemberVM[]; tops: MatchVM[]; intro: string; question: string; onClose: () => void;
}) {
  const reduce = useReducedMotion();
  const { sfx } = usePrefs();
  const [phase, setPhase] = useState<Phase>("intro");
  const [count, setCount] = useState(3);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const k = reduce ? 0.5 : 1;
    const at = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms * k));
    sfx("whoosh");
    at(2300, () => { setPhase("question"); sfx("pop"); });
    at(4900, () => { setPhase("cards"); sfx("whoosh"); });
    at(7600, () => { setPhase("count"); setCount(3); sfx("tick"); vibrate(8); });
    at(8600, () => { setCount(2); sfx("tick"); vibrate(8); });
    at(9600, () => { setCount(1); sfx("tick"); vibrate(8); });
    at(10600, () => { setPhase("reveal"); sfx("reveal"); vibrate(30); });
    const list = timers.current;
    return () => list.forEach(clearTimeout);
  }, [reduce, sfx]);

  const top = tops[0];
  const ox = [-120, -40, 40, 120];

  return (
    <motion.div role="dialog" aria-modal="true" aria-label="Revelação do seu bestie match"
      className="fixed inset-0 z-[85] flex items-center justify-center overflow-hidden px-5"
      style={{ background: "radial-gradient(circle at 50% 35%, #FFF8F2 0%, #F9D4E5 50%, #D6C2F3 100%)" }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 1.03 }} transition={{ duration: .5 }}>
      {[...Array(12)].map((_, i) => (
        <span key={i} aria-hidden className="absolute animate-twinkle" style={{ left: `${(i * 29 + 5) % 100}%`, top: `${(i * 47 + 9) % 100}%`, animationDelay: `${(i % 5) * .4}s` }}>
          {i % 3 ? <Sparkle size={10 + (i % 4) * 4} color={i % 2 ? "#fff" : "#A991D4"} /> : <Star size={14} />}
        </span>
      ))}

      <button onClick={onClose} className="absolute right-4 z-10 text-sm font-semibold text-ink-soft underline-offset-4 hover:underline" style={{ top: "calc(var(--safe-top) + 14px)" }}>
        {phase === "reveal" ? "fechar" : "pular"}
      </button>

      <AnimatePresence mode="wait">
        {phase === "intro" && (
          <motion.div key="intro" className="text-center" initial={{ opacity: 0, y: 20, filter: "blur(8px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: -20, filter: "blur(6px)" }} transition={{ duration: .8 }}>
            <p className="kicker">rodada encerrada ♡</p>
            <h2 className="font-serif mt-2 text-[2.8rem] italic leading-tight text-ink sm:text-6xl">{intro}</h2>
          </motion.div>
        )}
        {phase === "question" && (
          <motion.div key="q" className="max-w-md text-center" initial={{ opacity: 0, scale: .92 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.05 }} transition={{ duration: .6 }}>
            <Heart size={44} className="mx-auto mb-3 animate-float" />
            <h2 className="font-display text-[2.3rem] leading-[1.02] text-cherry">{question}</h2>
          </motion.div>
        )}
        {(phase === "cards" || phase === "count") && (
          <motion.div key="cards" className="flex flex-col items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: .9 }}>
            <p className="font-hand mb-6 text-3xl text-ink">uma dessas quatro…</p>
            <div className="relative h-[150px] w-[320px]">
              {friends.map((f, i) => (
                <motion.div key={f.id} className="absolute left-1/2 top-0" style={{ marginLeft: -49 }}
                  initial={{ x: 0, y: 60, rotate: 0, opacity: 0 }}
                  animate={reduce ? { x: ox[i % 4] * .8, y: 0, rotate: (i - 1.5) * 5, opacity: 1 }
                    : { x: [ox[i % 4], ox[(i + 1) % 4], ox[(i + 3) % 4], ox[i % 4]], y: [0, -14, 8, 0], rotate: [(i - 1.5) * 6, (1.5 - i) * 8, (i - 1.5) * 4, (i - 1.5) * 6], opacity: 1 }}
                  transition={reduce ? { duration: .4 } : { duration: 1.6, repeat: Infinity, ease: "easeInOut", delay: i * .05 }}>
                  <MiniPolaroid m={f} />
                </motion.div>
              ))}
            </div>
            <div className="mt-10 grid h-28 place-items-center">
              <AnimatePresence mode="popLayout">
                {phase === "count" && (
                  <motion.span key={count} className="font-display text-[6rem] leading-none text-cherry" style={{ textShadow: "4px 4px 0 #fff" }}
                    initial={{ scale: 2.2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: .4, opacity: 0 }} transition={{ type: "spring", stiffness: 300, damping: 18 }}>
                    {count}
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
        {phase === "reveal" && (
          <motion.div key="reveal" className="relative z-[3] flex max-h-full flex-col items-center overflow-y-auto pb-10 pt-16 text-center"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            {top ? (
              <>
                <motion.h2 className="title-pop text-[3.1rem] sm:text-[4rem]" initial={{ scale: .3, rotate: -8, opacity: 0 }} animate={{ scale: 1, rotate: -3, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 260, damping: 14 }}>
                  IT&apos;S A MATCH! ♡
                </motion.h2>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-6">
                  {tops.map((t, i) => (
                    <motion.div key={t.friend.id} initial={{ y: 80, rotate: 12, opacity: 0 }} animate={{ y: 0, rotate: i % 2 ? 3 : -3, opacity: 1 }}
                      transition={{ delay: .35 + i * .2, type: "spring", stiffness: 140, damping: 14 }}>
                      <DuoPolaroid a={me} b={t.friend} size={tops.length > 1 ? 92 : 118} tilt={0} />
                    </motion.div>
                  ))}
                </div>
                <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .9 }}>
                  <p className="font-display mt-6 text-[2rem] leading-none text-ink">
                    {me.display_name} + {tops.map((t) => t.friend.display_name).join(" & ")}
                  </p>
                  <p className="mt-2 text-lg font-semibold text-ink-soft">
                    <span className="font-display text-[2.6rem] text-cherry">{fmtPct(top.final)}</span> de compatibilidade
                  </p>
                  {tops.length > 1 && <p className="font-hand mt-1 text-2xl text-grape">empate! seu coração está dividido</p>}
                  {top.mutual && <p className="chip mt-3">match recíproco 🫶</p>}
                  {!top.definitive && (
                    <p className="mx-auto mt-3 max-w-xs text-sm text-ink-soft"><span className="chip chip-lilac mr-1">provisório</span>ainda faltam algumas respostas para fechar o resultado.</p>
                  )}
                  <button className="btn btn-primary mt-6" onClick={onClose}>Ver todos os detalhes <Heart size={18} color="#fff" /></button>
                </motion.div>
              </>
            ) : (
              <div className="max-w-sm">
                <p className="text-5xl">💌</p>
                <h2 className="font-display mt-3 text-3xl text-cherry">Ainda não deu para calcular</h2>
                <p className="mt-2 text-ink-soft">Faltam respostas suficientes para formar um match. Assim que as meninas responderem, ele aparece aqui.</p>
                <button className="btn btn-primary mt-5" onClick={onClose}>Ok!</button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {phase === "reveal" && top && <><Confetti /><FloatingHearts /></>}
    </motion.div>
  );
}
