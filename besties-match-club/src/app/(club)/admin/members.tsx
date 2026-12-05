"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { adminRecoveryLink, inviteUrl } from "@/lib/actions";
import type { Member } from "@/lib/types";
import { Avatar } from "@/components/avatar";
import { errMsg, usePrefs } from "@/components/providers";
import { IconCopy } from "@/components/icons";

type Inv = { member_id: string; created_at: string; expires_at: string; used_at: string | null; revoked_at: string | null };

export function MembersAdmin({ members, meId, invites }: { members: Member[]; meId: string; invites: Inv[] }) {
  return (
    <div className="space-y-4">
      <p className="rounded-2xl bg-white p-4 text-sm text-ink-soft">
        Cada convite é um link pessoal, de uso único, válido por 14 dias. Envie pelo WhatsApp: ela cria o e-mail e a senha e entra direto no perfil dela. Ninguém de fora consegue se cadastrar.
      </p>
      {members.map((m) => <MemberRow key={m.id} m={m} isMe={m.id === meId} invite={invites.find((i) => i.member_id === m.id)} />)}
    </div>
  );
}

function MemberRow({ m, isMe, invite }: { m: Member; isMe: boolean; invite?: Inv }) {
  const router = useRouter();
  const sb = supabaseBrowser();
  const { toast, sfx } = usePrefs();
  const [name, setName] = useState(m.display_name);
  const [link, setLink] = useState<{ url: string; kind: "invite" | "reset" } | null>(null);
  const [busy, setBusy] = useState(false);
  const hasAccount = !!m.joined_at;
  const pending = invite && !invite.used_at && !invite.revoked_at && new Date(invite.expires_at) > new Date();

  async function update(patch: Partial<{ display_name: string; role: string; is_active: boolean }>) {
    setBusy(true);
    const { error } = await sb.rpc("admin_update_member", { p_member: m.id, p_display_name: patch.display_name ?? name, p_role: patch.role ?? m.role, p_is_active: patch.is_active ?? m.is_active });
    setBusy(false);
    if (error) return toast(errMsg(error), { tone: "error" });
    toast("Integrante atualizada.", { emoji: "✅" }); router.refresh();
  }

  async function invitation() {
    setBusy(true);
    const { data, error } = await sb.rpc("create_invite", { p_member: m.id });
    if (error) { setBusy(false); return toast(errMsg(error), { tone: "error" }); }
    const url = await inviteUrl(data as string);
    setBusy(false); setLink({ url, kind: "invite" }); sfx("success"); router.refresh();
  }

  async function reset() {
    setBusy(true);
    const r = await adminRecoveryLink(m.id);
    setBusy(false);
    if (r.error || !r.url) return toast(r.error ?? "Erro", { tone: "error" });
    setLink({ url: r.url, kind: "reset" }); sfx("success");
  }

  const waText = link ? encodeURIComponent(link.kind === "invite"
    ? `💌 ${m.display_name}, seu convite secreto pro Besties Match Club chegou! Abre aqui e cria sua senha: ${link.url}`
    : `🔑 ${m.display_name}, aqui está seu link para criar uma senha nova no Besties Match Club: ${link.url}`) : "";

  return (
    <section className="paper p-4">
      <div className="flex items-center gap-3">
        <Avatar m={m} size={48} />
        <div className="flex-1">
          <p className="font-display text-xl leading-none">{m.display_name} {m.role === "admin" && <span title="administradora">👑</span>}</p>
          <p className="mt-1 text-xs font-semibold text-ink-soft">
            {!m.is_active ? "acesso pausado" : hasAccount ? `conta ativa desde ${new Date(m.joined_at!).toLocaleDateString("pt-BR")}` : pending ? `convite enviado · expira ${new Date(invite!.expires_at).toLocaleDateString("pt-BR")}` : "sem convite"}
          </p>
        </div>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto_auto]">
        <input className="field" aria-label={`Nome de exibição de ${m.display_name}`} value={name} maxLength={40} onChange={(e) => setName(e.target.value)} onBlur={() => name !== m.display_name && update({ display_name: name })} />
        <select className="field" aria-label="Permissão" value={m.role} disabled={busy} onChange={(e) => update({ role: e.target.value })}>
          <option value="member">Integrante</option><option value="admin">Administradora</option>
        </select>
        {!isMe && (
          <button className="btn btn-soft" disabled={busy} onClick={() => update({ is_active: !m.is_active })}>{m.is_active ? "Pausar acesso" : "Reativar"}</button>
        )}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {!hasAccount && <button className="btn btn-primary btn-sm" disabled={busy} onClick={invitation}>{pending ? "Gerar novo convite" : "Gerar convite"}</button>}
        {hasAccount && <button className="btn btn-soft btn-sm" disabled={busy} onClick={reset}>Link de nova senha</button>}
      </div>
      {link && (
        <div className="mt-3 rounded-2xl border border-dashed border-bubblegum bg-blush/30 p-3">
          <p className="text-xs font-bold uppercase tracking-wider text-cherry">{link.kind === "invite" ? "Convite pronto (só aparece agora)" : "Link de nova senha (uso único, expira em 1 hora)"}</p>
          <p className="mt-1 break-all font-mono text-xs">{link.url}</p>
          <div className="mt-2 flex gap-2">
            <button className="btn btn-soft btn-sm" onClick={() => { void navigator.clipboard.writeText(link.url); toast("Link copiado!", { emoji: "📋" }); }}><IconCopy width={16} height={16} /> copiar</button>
            <a className="btn btn-primary btn-sm" href={`https://wa.me/?text=${waText}`} target="_blank" rel="noopener noreferrer">Enviar no WhatsApp</a>
          </div>
        </div>
      )}
    </section>
  );
}
