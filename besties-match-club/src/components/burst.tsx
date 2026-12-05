"use client";
import { motion, useReducedMotion } from "motion/react";
import { Heart, Sparkle } from "./deco";

const COLORS = ["#EB76AD", "#D6C2F3", "#F9D4E5", "#D43C60", "#A991D4", "#F2C94C", "#8EC5F0"];

/** Explosão leve de confetes e corações (≈36 elementos, só transform/opacity). */
export function Burst({ count = 36, className = "" }: { count?: number; className?: string }) {
  const reduce = useReducedMotion();
  if (reduce) return null;
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 overflow-visible ${className}`}>
      {Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2 + (i % 3) * .2;
        const dist = 120 + ((i * 47) % 140);
        const kind = i % 6;
        return (
          <motion.span key={i} className="absolute left-1/2 top-24"
            initial={{ x: 0, y: 0, opacity: 1, scale: .4, rotate: 0 }}
            animate={{ x: Math.cos(angle) * dist, y: Math.sin(angle) * dist + 120, opacity: 0, scale: 1, rotate: (i % 2 ? 1 : -1) * 220 }}
            transition={{ duration: 1.6 + (i % 5) * .15, ease: [.15, .7, .3, 1], delay: (i % 4) * .03 }}>
            {kind === 0 ? <Heart size={18} color={COLORS[i % COLORS.length]} /> : kind === 1 ? <Sparkle size={14} color={COLORS[(i + 2) % COLORS.length]} />
              : <span className="block h-2.5 w-1.5 rounded-[2px]" style={{ background: COLORS[i % COLORS.length] }} />}
          </motion.span>
        );
      })}
    </div>
  );
}
