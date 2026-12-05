// Besties Match Club ♡ · Edge Function de contas (sem dependências externas)
// Roda no Supabase com a SERVICE ROLE injetada pelo próprio Supabase:
// a chave nunca sai do servidor e não precisa existir na Vercel.
//
//  POST { action: "accept_invite", token, email, password }
//      → cria a conta da integrante convidada (e-mail já confirmado) e vincula ao perfil.
//  POST { action: "recovery_link", member_id }  (Authorization: Bearer <jwt da admin>)
//      → gera um token de redefinição de senha para a admin enviar no WhatsApp.

const URL_ = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const admin = { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json" };

async function api(path: string, init: RequestInit = {}, headers: Record<string, string> = admin) {
  const res = await fetch(`${URL_}${path}`, { ...init, headers: { ...headers, ...(init.headers as Record<string, string> ?? {}) } });
  const text = await res.text();
  let data: unknown = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { ok: res.ok, status: res.status, data: data as any };
}
const rpc = (fn: string, args: Record<string, unknown>) => api(`/rest/v1/rpc/${fn}`, { method: "POST", body: JSON.stringify(args) });

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

async function acceptInvite(body: Record<string, unknown>) {
  const token = String(body.token ?? "").trim();
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  if (!/^[a-f0-9]{48}$/.test(token)) return json({ error: "Convite inválido." }, 400);
  if (!EMAIL_RE.test(email)) return json({ error: "Digite um e-mail válido." }, 400);
  if (password.length < 8) return json({ error: "A senha precisa ter pelo menos 8 caracteres." }, 400);

  const info = await rpc("invite_info", { p_token: token });
  if (!info.ok) return json({ error: "Não foi possível validar o convite." }, 500);
  if (!info.data) return json({ error: "Esse convite expirou ou já foi usado. Peça um novo para a Hay ♡" }, 410);

  const created = await api("/auth/v1/admin/users", {
    method: "POST",
    body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { display_name: info.data.display_name } }),
  });
  if (!created.ok || !created.data?.id) {
    const raw = JSON.stringify(created.data ?? "");
    const msg = /already|registered|exists/i.test(raw) ? "Esse e-mail já está cadastrado. Use outro ou faça login."
      : /password/i.test(raw) ? "Escolha uma senha mais forte." : "Não foi possível criar sua conta agora.";
    return json({ error: msg }, 400);
  }

  const consumed = await rpc("consume_invite", { p_token: token, p_user: created.data.id });
  if (!consumed.ok) {
    await api(`/auth/v1/admin/users/${created.data.id}`, { method: "DELETE" });
    return json({ error: "Esse convite expirou ou já foi usado." }, 410);
  }
  return json({ ok: true, display_name: info.data.display_name });
}

async function recoveryLink(req: Request, body: Record<string, unknown>) {
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!jwt) return json({ error: "Não autenticada." }, 401);
  const who = await api("/auth/v1/user", {}, { apikey: SERVICE, Authorization: `Bearer ${jwt}` });
  if (!who.ok || !who.data?.id) return json({ error: "Sessão inválida." }, 401);

  const callerRes = await api(`/rest/v1/members?user_id=eq.${who.data.id}&select=id,group_id,role,is_active`);
  const caller = callerRes.data?.[0];
  if (!caller || !caller.is_active || caller.role !== "admin") return json({ error: "Apenas a administradora pode gerar esse link." }, 403);

  const memberId = String(body.member_id ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(memberId)) return json({ error: "Integrante inválida." }, 400);
  const targetRes = await api(`/rest/v1/members?id=eq.${memberId}&select=id,group_id,user_id,display_name`);
  const target = targetRes.data?.[0];
  if (!target || target.group_id !== caller.group_id) return json({ error: "Integrante não encontrada." }, 404);
  if (!target.user_id) return json({ error: "Ela ainda não criou a conta. Gere um convite." }, 400);

  const u = await api(`/auth/v1/admin/users/${target.user_id}`);
  if (!u.ok || !u.data?.email) return json({ error: "Conta sem e-mail." }, 400);

  const link = await api("/auth/v1/admin/generate_link", { method: "POST", body: JSON.stringify({ type: "recovery", email: u.data.email }) });
  const hashed = link.data?.hashed_token ?? link.data?.properties?.hashed_token;
  if (!link.ok || !hashed) return json({ error: "Não foi possível gerar o link." }, 500);
  // Devolvemos só o token hash: o app monta o link próprio (/auth/confirm), que funciona em qualquer navegador.
  return json({ ok: true, token_hash: hashed, display_name: target.display_name });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "JSON inválido." }, 400); }
  try {
    if (body.action === "accept_invite") return await acceptInvite(body);
    if (body.action === "recovery_link") return await recoveryLink(req, body);
    return json({ error: "Ação desconhecida." }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: "Erro inesperado." }, 500);
  }
});
