"use client";
import { motion, useReducedMotion } from "motion/react";
import { Heart } from "@/components/deco";

const COLORS = ["#EB76AD", "#D6C2F3", "#F9D4E5", "#D43C60", "#A991D4", "#F2C94C", "#8EC5F0"];

/** Confetes e corações leves (~40 elementos, posições determinísticas). */
export function Confetti({ count = 40 }: { count?: number }) {
  const reduce = useReducedMotion();
  if (reduce) return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[2] overflow-hidden">
      {Array.from({ length: count }, (_, i) => {
        const x = (i * 37 + 11) % 100;
        const drift = ((i * 53) % 40) - 20;
        const dur = 2.6 + ((i * 7) % 10) / 6;
        const delay = (i % 12) * 0.09;
        const heart = i % 4 === 0;
        const color = COLORS[i % COLORS.length];
        return (
          <motion.span key={i} className="absolute top-0" style={{ left: `${x}%` }}
            initial={{ y: "-8vh", x: 0, rotate: 0, opacity: 0 }}
            animate={{ y: "108vh", x: drift * 3, rotate: (i % 2 ? 1 : -1) * 540, opacity: [0, 1, 1, 0.8] }}
            transition={{ duration: dur, delay, ease: "easeIn", repeat: 1, repeatDelay: 0.4 }}>
            {heart ? <Heart size={14 + (i % 3) * 5} color={color} />
              : <span className="block rounded-[2px]" style={{ width: 7 + (i % 3) * 2, height: 12 + (i % 4) * 2, background: color }} />}
          </motion.span>
        );
      })}
    </div>
  );
}

export function FloatingHearts({ count = 10 }: { count?: number }) {
  const reduce = useReducedMotion();
  if (reduce) return null;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {Array.from({ length: count }, (_, i) => (
        <motion.span key={i} className="absolute bottom-0" style={{ left: `${(i * 41 + 7) % 95}%` }}
          initial={{ y: 40, opacity: 0, scale: .6 }}
          animate={{ y: -520, opacity: [0, 1, 0], scale: [0.6, 1, 0.8] }}
          transition={{ duration: 4 + (i % 4), delay: i * 0.45, repeat: Infinity, ease: "easeOut" }}>
          <Heart size={16 + (i % 3) * 6} color={COLORS[i % COLORS.length]} />
        </motion.span>
      ))}
    </div>
  );
}
