import type { Computed } from "@/lib/scoring";

/** Conquistas derivadas dos resultados da rodada (calculadas, não armazenadas). */
export function resultBadges(c: Computed): { member_id: string; code: "perfect_score" | "fortune_teller" | "mutual" }[] {
  const out: { member_id: string; code: "perfect_score" | "fortune_teller" | "mutual" }[] = [];
  for (const m of c.members) {
    const friends = c.members.filter((f) => f.id !== m.id);
    if (friends.some((f) => { const k = c.knowledge(m.id, f.id); return k.percent === 100 && k.completed && k.graded >= 5; })) {
      out.push({ member_id: m.id, code: "perfect_score" });
    }
    const pred = c.raw.predictions.find((p) => p.member_id === m.id);
    if (pred && c.matches.get(`${m.id}:${pred.predicted_member_id}`)?.isTop) out.push({ member_id: m.id, code: "fortune_teller" });
    if (friends.some((f) => c.matches.get(`${m.id}:${f.id}`)?.mutual)) out.push({ member_id: m.id, code: "mutual" });
  }
  return out;
}
