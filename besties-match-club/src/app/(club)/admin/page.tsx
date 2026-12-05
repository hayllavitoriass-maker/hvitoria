import Link from "next/link";
import { getClub, getProgress } from "@/lib/club";
import { COMPAT_CATEGORIES, QUESTION_SELECT, type Question } from "@/lib/types";
import { QuestionEditor, type Template } from "@/components/question-editor";
import { Avatar } from "@/components/avatar";
import { Empty, PageTitle } from "@/components/ui";
import { MembersAdmin } from "./members";
import { RoundsAdmin } from "./rounds";
import { SettingsAdmin } from "./settings";
import { SuggestionsAdmin } from "./suggestions";
import { TemplatesAdmin } from "./templates";

export const metadata = { title: "Painel da Hay" };

const TABS = [
  ["geral", "Visão geral"], ["rodadas", "Rodadas"], ["integrantes", "Integrantes"], ["compat", "Questionário"],
  ["sugestoes", "Sugestões"], ["banco", "Banco padrão"], ["config", "Identidade & regras"],
] as const;

export default async function Page({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const { aba = "geral" } = await searchParams;
  const { isAdmin, supabase, members, rounds, active, group, me } = await getClub();
  if (!isAdmin) return <Empty emoji="👑" title="Área da administração">Só a administradora do clube acessa este painel.</Empty>;

  const { count: pendingSug } = await supabase.from("question_suggestions").select("id", { count: "exact", head: true }).eq("status", "pending");

  let body: React.ReactNode = null;
  if (aba === "geral") {
    const progress = active ? await getProgress(active.id) : null;
    body = !active || !progress ? <Empty emoji="🎀" title="Nenhuma rodada aberta">Crie uma nova rodada na aba Rodadas.</Empty> : (
      <div className="space-y-5">
        <section className="paper overflow-x-auto p-5">
          <h2 className="font-display text-xl">Quem respondeu o quiz de quem</h2>
          <p className="mb-3 text-sm text-ink-soft">Linhas: quem responde · Colunas: dona do quiz. Você vê o andamento, nunca as respostas.</p>
          <table className="min-w-[420px] border-separate border-spacing-1 text-center text-sm">
            <thead><tr><th />{members.map((m) => <th key={m.id} className="pb-1"><Avatar m={m} size={30} /></th>)}</tr></thead>
            <tbody>
              {members.map((g) => (
                <tr key={g.id}>
                  <th className="pr-2 text-left font-semibold">{g.display_name}</th>
                  {members.map((t) => {
                    if (g.id === t.id) return <td key={t.id} className="rounded-xl bg-line/50">—</td>;
                    const p = progress.pairs.find((x) => x.guesser_id === g.id && x.target_id === t.id);
                    return <td key={t.id} className={`rounded-xl px-2 py-2 font-bold ${p?.status === "completed" ? "bg-[#DFF5E7] text-[#1E7B4A]" : p ? "bg-lilac/50" : "bg-white"}`}>
                      {p?.status === "completed" ? "✓" : p ? `${p.answered}/${p.total}` : "·"}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="paper p-5">
          <h2 className="font-display text-xl">Checklist da rodada {active.number}</h2>
          <ul className="mt-3 space-y-2">
            {members.map((m) => {
              const x = progress.members.find((y) => y.member_id === m.id);
              return (
                <li key={m.id} className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-white p-3">
                  <Avatar m={m} size={32} /><b className="mr-auto">{m.display_name}</b>
                  <span className={`chip ${x?.quiz_version ? "chip-ok" : "chip-cream"}`}>quiz {x?.quiz_version ? `v${x.quiz_version}` : "não publicado"}</span>
                  <span className={`chip ${x?.compat_submitted ? "chip-ok" : "chip-cream"}`}>compat {x?.compat_submitted ? "✓" : `${x?.compat_answered ?? 0}/${progress.compat_total}`}</span>
                  <span className={`chip ${x?.predicted ? "chip-ok" : "chip-cream"}`}>previsão {x?.predicted ? "✓" : "—"}</span>
                </li>
              );
            })}
          </ul>
          <Link href="/admin?aba=rodadas" className="btn btn-primary mt-4">Gerenciar liberação dos resultados</Link>
        </section>
      </div>
    );
  } else if (aba === "rodadas") {
    body = <RoundsAdmin rounds={rounds} weights={group.settings.default_weights ?? null} />;
  } else if (aba === "integrantes") {
    const { data: invites } = await supabase.from("invites").select("member_id, created_at, expires_at, used_at, revoked_at").order("created_at", { ascending: false });
    body = <MembersAdmin members={members} meId={me.id} invites={invites ?? []} />;
  } else if (aba === "compat") {
    const { data: draftId, error } = await supabase.rpc("ensure_compat_draft");
    if (error) throw error;
    const [{ data: versions }, { data: qs }] = await Promise.all([
      supabase.from("compat_versions").select("id, version_number, status, dirty, published_at").order("version_number", { ascending: false }),
      supabase.from("questions").select(QUESTION_SELECT).eq("compat_version_id", draftId).order("position"),
    ]);
    const draft = versions?.find((v) => v.id === draftId);
    const pub = versions?.find((v) => v.status === "published");
    body = (
      <>
        <p className="mb-4 rounded-2xl bg-white p-4 text-sm text-ink-soft">
          Edite o rascunho e publique uma nova versão. <b>A rodada em andamento continua usando a versão em que começou</b> (v{rounds.find((r) => r.status !== "closed") ? versions?.find((v) => v.id === active?.compat_version_id)?.version_number : "—"}), para todas compararem as mesmas perguntas. A nova versão entra na próxima rodada.
        </p>
        <QuestionEditor mode="compat" versionId={draftId as string} versionNumber={draft?.version_number ?? 1} dirty={!!draft?.dirty}
          publishedVersion={pub?.version_number ?? null} initialQuestions={(qs ?? []) as unknown as Question[]} initialKeys={[]}
          templates={[]} memberId={me.id} categories={COMPAT_CATEGORIES} />
      </>
    );
  } else if (aba === "sugestoes") {
    const { data: sug } = await supabase.from("question_suggestions").select("id, author_id, prompt, type, category, options, status, created_at").order("created_at", { ascending: false });
    body = <SuggestionsAdmin items={sug ?? []} members={members} />;
  } else if (aba === "banco") {
    const { data: t } = await supabase.from("question_templates").select("id, kind, category, type, prompt, options, position").order("position");
    body = <TemplatesAdmin templates={(t ?? []) as (Template & { position: number })[]} groupId={group.id} />;
  } else if (aba === "config") {
    body = <SettingsAdmin group={group} />;
  }

  return (
    <div>
      <PageTitle kicker="👑 painel administrativo" title="Painel da Hay">
        Você cuida do funcionamento do clube. Gabaritos e respostas secretas das meninas continuam invisíveis aqui.
      </PageTitle>
      <nav className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none" aria-label="Seções do painel">
        {TABS.map(([k, l]) => (
          <Link key={k} href={`/admin?aba=${k}`} aria-current={aba === k ? "page" : undefined}
            className={`chip shrink-0 !px-4 !py-2 !text-sm ${aba === k ? "" : "chip-cream"}`}>
            {l}{k === "sugestoes" && pendingSug ? ` (${pendingSug})` : ""}
          </Link>
        ))}
      </nav>
      {body}
    </div>
  );
}
