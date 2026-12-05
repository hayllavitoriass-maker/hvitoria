"use server";
import { headers } from "next/headers";
import { supabaseServer } from "./supabase/server";

async function siteUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
}

async function callFunction(body: Record<string, unknown>, jwt?: string) {
  const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/club-auth`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      ...(jwt ? { Authorization: `Bearer ${jwt}` } : {}),
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({ error: "Resposta inválida do servidor." }));
  return data as { ok?: boolean; error?: string; [k: string]: unknown };
}

/** Aceita o convite: cria a conta (via Edge Function) e já faz o login. */
export async function acceptInvite(token: string, email: string, password: string) {
  const r = await callFunction({ action: "accept_invite", token, email, password });
  if (!r.ok) return { error: r.error ?? "Não foi possível criar sua conta." };
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
  if (error) return { error: "Conta criada! Agora é só entrar com seu e-mail e senha." };
  return { ok: true };
}

/** Admin: gera um link de nova senha para enviar a uma integrante (sem depender de e-mail). */
export async function adminRecoveryLink(memberId: string) {
  const supabase = await supabaseServer();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return { error: "Sessão expirada." };
  const r = await callFunction({ action: "recovery_link", member_id: memberId }, session.access_token);
  if (!r.ok) return { error: r.error ?? "Não foi possível gerar o link." };
  const url = `${await siteUrl()}/auth/confirm?token_hash=${encodeURIComponent(String(r.token_hash))}&type=recovery&next=/redefinir-senha`;
  return { ok: true, url, display_name: r.display_name as string };
}

/** Links de convite e recuperação apontam para o domínio público do site. */
export async function inviteUrl(token: string) {
  return `${await siteUrl()}/convite/${token}`;
}

export async function recoveryRedirect() {
  return `${await siteUrl()}/auth/callback?next=/redefinir-senha`;
}
