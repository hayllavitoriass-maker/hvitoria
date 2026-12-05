import "server-only";
import { cache } from "react";
import { getClub } from "./club";
import { computeRound, type RoundRaw } from "./scoring";
import { isReleased } from "./types";

/** Dados da rodada calculados no servidor. null = rodada ainda não liberada. */
export const getRoundResults = cache(async (roundId: string) => {
  const { supabase } = await getClub();
  const { data, error } = await supabase.rpc("get_round_raw", { p_round: roundId });
  if (error || !data) return null;
  return computeRound(data as RoundRaw);
});

/** Rodada a exibir nos resultados: a pedida (?rodada=N) ou a mais recente já liberada. */
export async function pickReleasedRound(n?: string | string[]) {
  const { rounds } = await getClub();
  const released = rounds.filter((r) => isReleased(r) && !r.archived);
  const wanted = typeof n === "string" ? Number(n) : NaN;
  const round = rounds.find((r) => r.number === wanted && isReleased(r)) ?? released[0] ?? null;
  return { round, released: rounds.filter((r) => isReleased(r)) };
}
