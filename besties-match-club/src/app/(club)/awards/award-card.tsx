"use client";
import { motion } from "motion/react";
import { Avatar, type AvatarMember } from "@/components/avatar";
import { Heart, Lock, Sparkle, Star } from "@/components/deco";

export interface AwardView {
  code: string; title: string; subtitle: string; emoji: string; value: string | null; granted: boolean; reason?: string;
  winners: (AvatarMember & { id: string })[][];
}

const TAPES = ["rgba(249,212,229,.85)", "rgba(214,194,243,.85)", "rgba(255,241,184,.9)", "rgba(205,231,250,.9)"];

export function AwardCard({ award: a, index }: { award: AwardView; index: number }) {
  return (
    <motion.article className={`paper relative overflow-hidden p-5 ${a.granted ? "" : "opacity-80"}`}
      initial={{ opacity: 0, y: 20, rotate: index % 2 ? 1.5 : -1.5 }} whileInView={{ opacity: 1, y: 0, rotate: index % 2 ? .6 : -.6 }}
      viewport={{ once: true }} transition={{ delay: (index % 3) * .08, type: "spring", stiffness: 160, damping: 18 }}>
      <span className="tape" style={{ ["--tape" as string]: TAPES[index % TAPES.length] }} />
      {a.granted && (
        <div aria-hidden className="pointer-events-none absolute inset-0">
          {[0, 1, 2, 3, 4].map((i) => (
            <motion.span key={i} className="absolute" style={{ left: `${12 + i * 19}%`, top: `${8 + (i % 2) * 10}%` }}
              animate={{ y: [0, -6, 0], opacity: [.4, 1, .4], rotate: [0, 20, 0] }} transition={{ repeat: Infinity, duration: 2.4 + i * .3, delay: i * .25 }}>
              {i % 2 ? <Sparkle size={12} color="#F2C94C" /> : i === 2 ? <Heart size={12} /> : <Star size={12} />}
            </motion.span>
          ))}
        </div>
      )}
      <div className="relative pt-3 text-center">
        <span className="text-5xl" aria-hidden>{a.emoji}</span>
        <h3 className="font-display mt-2 text-2xl text-cherry">{a.title}</h3>
        <p className="font-serif text-[15px] italic text-ink-soft">{a.subtitle}</p>
        {a.granted ? (
          <>
            <div className="mt-4 flex flex-wrap justify-center gap-4">
              {a.winners.map((w, i) => (
                <div key={i} className="flex flex-col items-center">
                  <span className="flex">{w.map((m, j) => <Avatar key={m.id} m={m} size={52} className={j ? "-ml-3" : ""} />)}</span>
                  <span className="font-hand mt-1 text-xl leading-none">{w.map((m) => m.display_name).join(" + ")}</span>
                </div>
              ))}
            </div>
            {a.value && <p className="chip mt-3">{a.value}</p>}
            {a.winners.length > 1 && <p className="mt-2 text-xs text-ink-soft">empate! todas levam o troféu ♡</p>}
          </>
        ) : (
          <div className="mt-4 flex flex-col items-center gap-2">
            <Lock size={30} color="#EDE4FA" />
            <p className="text-sm text-ink-soft">{a.reason ?? "Aguardando dados suficientes."}</p>
          </div>
        )}
      </div>
    </motion.article>
  );
}
