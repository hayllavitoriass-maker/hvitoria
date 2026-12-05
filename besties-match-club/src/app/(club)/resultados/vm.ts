import type { Affinity, Computed, Knowledge } from "@/lib/scoring";
import { pairInsights } from "@/lib/scoring";
import type { Member } from "@/lib/types";

export interface MemberVM { id: string; slug: string; display_name: string; nickname: string | null; emoji: string; color: string; avatar_path: string | null }
export interface MatchVM {
  friend: MemberVM; final: number | null; definitive: boolean; missing: string[]; isTop: boolean; mutual: boolean;
  affinity: Affinity; vk: Knowledge; fk: Knowledge; insights: string[];
}

export const INTEREST_CATS = ["Gostos", "Diversão", "Estética", "Música", "Filmes", "Preferências", "Estilo de vida"];

/** Dados de exibição da integrante: usa o perfil atual (foto/cor) e cai para o retrato da rodada. */
export function memberVM(c: Computed, current: Member[], id: string): MemberVM {
  const raw = c.memberById.get(id);
  const cur = current.find((m) => m.id === id);
  const src = cur ?? raw!;
  return { id, slug: src.slug, display_name: src.display_name, nickname: src.nickname ?? null, emoji: src.emoji, color: src.color, avatar_path: src.avatar_path };
}

/** Ranking da integrante já serializável (sem Map/funções). */
export function rankingVM(c: Computed, current: Member[], viewer: string): MatchVM[] {
  return (c.rankings.get(viewer) ?? []).map((m) => ({
    friend: memberVM(c, current, m.friend),
    final: m.final, definitive: m.definitive, missing: m.missing, isTop: m.isTop, mutual: m.mutual,
    affinity: m.affinity, vk: m.viewerKnowsFriend, fk: m.friendKnowsViewer,
    insights: pairInsights(c, viewer, m.friend),
  }));
}
