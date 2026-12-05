"use client";
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { LOADING_LINES } from "@/lib/catalog";
import { Heart } from "./deco";

export function LoadingLine() {
  const [i, setI] = useState(0);
  useEffect(() => { setI(Math.floor(Date.now() / 1000) % LOADING_LINES.length); const t = setInterval(() => setI((x) => (x + 1) % LOADING_LINES.length), 1600); return () => clearInterval(t); }, []);
  return (
    <div className="flex flex-col items-center gap-3">
      <motion.div animate={{ scale: [1, 1.18, 1] }} transition={{ repeat: Infinity, duration: .9 }}><Heart size={44} /></motion.div>
      <motion.p key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="font-hand text-2xl text-ink-soft">{LOADING_LINES[i]}</motion.p>
    </div>
  );
}
