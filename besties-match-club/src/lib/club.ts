import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { supabaseServer } from "./supabase/server";
import { MEMBER_COLS, ROUND_COLS, type Group, type Member, type Progress, type Round } from "./types";

export const getClub = cache(async () => {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");
  const { data: meId } = await supabase.rpc("current_member_id");
  if (!meId) redirect("/entrar?erro=sem-acesso");

  const [membersRes, groupRes, roundsRes, unreadRes] = await Promise.all([
    supabase.from("members").select(MEMBER_COLS).eq("is_active", true).order("position"),
    supabase.from("groups").select("id, name, slogan, settings").single(),
    supabase.from("rounds").select(ROUND_COLS).order("number", { ascending: false }),
    supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null),
  ]);
  const members = (membersRes.data ?? []) as Member[];
  const me = members.find((m) => m.id === meId)!;
  const rounds = (roundsRes.data ?? []) as Round[];
  const active = rounds.find((r) => r.status !== "closed") ?? null;
  return {
    supabase, user, me, members, friends: members.filter((m) => m.id !== me.id),
    group: groupRes.data as Group, rounds, active, unread: unreadRes.count ?? 0,
    isAdmin: me.role === "admin",
  };
});

export type Club = Awaited<ReturnType<typeof getClub>>;

export const getProgress = cache(async (roundId?: string) => {
  const { supabase } = await getClub();
  const { data } = await supabase.rpc("get_round_progress", { p_round: roundId ?? null });
  return (data ?? null) as Progress | null;
});
