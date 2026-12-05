"use client";
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Bow, Heart, Lock, Sparkle, Star } from "./deco";
import { usePrefs } from "./providers";

/** Abertura animada: um diário secreto que se abre. Exibida uma vez por sessão. */
export function DiaryIntro({ opening, storageKey = "bmc:intro" }: { opening: string; storageKey?: string }) {
  const [show, setShow] = useState(false);
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();
  const { sfx } = usePrefs();

  useEffect(() => {
    try { if (!sessionStorage.getItem(storageKey)) setShow(true); } catch { /* */ }
  }, [storageKey]);

  function openDiary() {
    if (open) return;
    setOpen(true); sfx("whoosh");
    try { sessionStorage.setItem(storageKey, "1"); } catch { /* */ }
    setTimeout(() => sfx("reveal"), 700);
    setTimeout(() => setShow(false), reduce ? 400 : 3100);
  }

  return (
    <AnimatePresence>
      {show && (
        <motion.div className="fixed inset-0 z-[90] grid place-items-center overflow-hidden px-6"
          style={{ background: "radial-gradient(circle at 50% 40%, #FFF8F2 0%, #F9D4E5 55%, #D6C2F3 100%)" }}
          exit={{ opacity: 0, scale: 1.04 }} transition={{ duration: .6 }}>
          {[...Array(14)].map((_, i) => (
            <span key={i} aria-hidden className="absolute animate-twinkle" style={{ left: `${(i * 37) % 100}%`, top: `${(i * 53) % 100}%`, animationDelay: `${(i % 5) * .5}s` }}>
              {i % 3 ? <Sparkle size={10 + (i % 4) * 4} color={i % 2 ? "#fff" : "#A991D4"} /> : <Heart size={12} color="#EB76AD" />}
            </span>
          ))}

          <div className="relative" style={{ perspective: 1400, width: "min(78vw, 320px)", aspectRatio: "3 / 4" }}>
            {/* página interna */}
            <div className="paper paper-lined absolute inset-0 flex flex-col items-center justify-center overflow-hidden rounded-[14px_22px_22px_14px] p-7 text-center">
              <motion.div initial={false} animate={open ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }} transition={{ delay: .75, duration: .7 }}>
                <p className="kicker mb-3">querido diário,</p>
                <p className="font-hand text-[2.1rem] leading-[1.05] text-ink">{opening}</p>
                <div className="mt-5 flex justify-center gap-2"><Heart size={22} /><Heart size={22} color="#D6C2F3" /><Heart size={22} color="#D43C60" /></div>
              </motion.div>
            </div>

            {/* capa */}
            <motion.button type="button" onClick={openDiary} aria-label="Abrir o diário secreto"
              className="absolute inset-0 origin-left cursor-pointer rounded-[14px_22px_22px_14px] text-left"
              style={{ transformStyle: "preserve-3d", backfaceVisibility: "hidden" }}
              initial={{ rotateY: 0, y: 30, opacity: 0 }}
              animate={open ? { rotateY: -165, y: 0, opacity: 1 } : { rotateY: 0, y: 0, opacity: 1 }}
              transition={open ? { duration: 1.2, ease: [.65, 0, .35, 1] } : { type: "spring", stiffness: 120, damping: 14 }}>
              <div className="absolute inset-0 rounded-[inherit] p-3"
                style={{ background: "linear-gradient(135deg,#F48FBF 0%,#EB76AD 45%,#C95A93 100%)", boxShadow: "inset 0 0 0 2px rgba(255,255,255,.35), 12px 20px 40px -14px rgba(120,30,80,.55)" }}>
                <div className="relative h-full rounded-[10px_16px_16px_10px] border-2 border-dashed border-white/70 p-5">
                  <div className="absolute inset-y-0 left-0 w-3 rounded-l-[8px] bg-black/10" />
                  <Bow size={58} color="#F9D4E5" className="absolute -top-6 left-1/2 -translate-x-1/2" />
                  <div className="mt-10 text-center">
                    <p className="font-hand text-xl text-white/90">secret diary</p>
                    <h1 className="font-display mt-2 text-[2.6rem] leading-[.9] text-white" style={{ textShadow: "3px 3px 0 #D43C60" }}>Besties<br />Match<br />Club</h1>
                    <p className="font-serif mt-3 text-sm italic text-white/90">keep out! ♡ members only</p>
                  </div>
                  <Star size={26} className="absolute bottom-16 left-5 rotate-[-12deg]" />
                  <span className="sticker absolute bottom-20 right-4 grid h-12 w-12 rotate-12 place-items-center text-2xl">💋</span>
                  <div className="absolute -right-4 top-1/2 grid -translate-y-1/2 place-items-center rounded-l-xl bg-[#F9D4E5] py-3 pl-2 pr-5 shadow-md">
                    <Lock size={28} />
                  </div>
                  <motion.p className="absolute inset-x-0 bottom-5 text-center text-xs font-bold uppercase tracking-[.2em] text-white"
                    animate={{ opacity: [0.5, 1, 0.5] }} transition={{ repeat: Infinity, duration: 1.8 }}>
                    toque para abrir
                  </motion.p>
                </div>
              </div>
            </motion.button>
          </div>
          <button onClick={() => { try { sessionStorage.setItem(storageKey, "1"); } catch {} setShow(false); }}
            className="absolute right-4 text-sm font-semibold text-ink-soft underline-offset-4 hover:underline" style={{ top: "calc(var(--safe-top) + 14px)" }}>
            pular
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
