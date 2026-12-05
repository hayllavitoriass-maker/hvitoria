import Link from "next/link";
import { getClub, getProgress } from "@/lib/club";
import { ACHIEVEMENTS } from "@/lib/catalog";
import { Avatar } from "@/components/avatar";
import { Bow } from "@/components/deco";
import { Card, PageTitle } from "@/components/ui";
import { ProfileForm } from "./profile-form";

export const metadata = { title: "Meu perfil" };

const fmtDate = (iso: string | null) => iso ? new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" }) : "—";

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ "bem-vinda"?: string }> }) {
  const sp = await searchParams;
  const { me, friends, members, supabase, active, rounds } = await getClub();
  const progress = active ? await getProgress(active.id) : null;
  const [{ data: ach }, { data: attempts }, { data: subs }] = await Promise.all([
    supabase.from("achievements").select("code, unlocked_at").eq("member_id", me.id),
    supabase.from("quiz_attempts").select("id, round_id, target_id, status, started_at, completed_at, quiz_version_id").eq("guesser_id", me.id).order("started_at", { ascending: false }),
    supabase.from("compat_submissions").select("round_id, completed_at").eq("member_id", me.id),
  ]);
  const unlocked = new Map((ach ?? []).map((a) => [a.code, a.unlocked_at as string]));
  const byId = new Map(members.map((m) => [m.id, m]));
  const roundById = new Map(rounds.map((r) => [r.id, r]));
  const pairs = progress?.pairs ?? [];
  const myP = progress?.members.find((x) => x.member_id === me.id);

  return (
    <>
      {sp["bem-vinda"] && (
        <div className="paper relative mb-6 overflow-hidden p-5 text-center" style={{ background: "linear-gradient(135deg,#F9D4E5,#D6C2F3)" }}>
          <Bow size={50} className="mx-auto" />
          <p className="font-display mt-1 text-2xl text-cherry">Bem-vinda ao clube, {me.display_name}! ♡</p>
          <p className="mt-1 text-sm text-ink">Coloca uma foto, escolhe seu emoji e sua cor. Depois é só montar seu quiz secreto.</p>
        </div>
      )}
      <PageTitle kicker="this is me" title="Meu perfil" />

      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <ProfileForm me={me} />

        <div className="space-y-5">
          <Card tape>
            <h2 className="font-display text-2xl">Conquistas</h2>
            <ul className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-3">
              {Object.entries(ACHIEVEMENTS).map(([code, a]) => {
                const at = unlocked.get(code);
                return (
                  <li key={code} className={`flex flex-col items-center rounded-2xl border p-2 text-center ${at ? "border-bubblegum/40 bg-white" : "border-dashed border-line bg-white/40 opacity-55 grayscale"}`}
                    title={a.desc}>
                    <span className="text-3xl" aria-hidden>{a.emoji}</span>
                    <span className="mt-1 text-[11px] font-bold leading-tight">{a.title}</span>
                    <span className="text-[10px] text-ink-soft">{at ? fmtDate(at) : "bloqueada"}</span>
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card tape="rgba(249,212,229,.85)">
            <h2 className="font-display text-2xl">Progresso nos quizzes</h2>
            {!active ? <p className="mt-2 text-sm text-ink-soft">Nenhuma rodada aberta agora.</p> : (
              <>
                <p className="mt-1 text-sm text-ink-soft">Rodada {active.number} · seu quiz {myP?.quiz_version ? `está na v${myP.quiz_version}` : "ainda não foi publicado"}.</p>
                <ul className="mt-4 space-y-3">
                  {friends.map((f) => {
                    const mine = pairs.find((p) => p.guesser_id === me.id && p.target_id === f.id);
                    const hers = pairs.find((p) => p.guesser_id === f.id && p.target_id === me.id);
                    const status = (p?: typeof mine) => !p ? "não começou" : p.status === "completed" ? "concluído ✓" : `${p.answered}/${p.total}`;
                    return (
                      <li key={f.id} className="flex items-center gap-3 rounded-2xl border border-line bg-white px-3 py-2.5">
                        <Avatar m={f} size={36} />
                        <div className="min-w-0 flex-1 text-sm">
                          <p className="font-bold">{f.display_name}</p>
                          <p className="text-xs text-ink-soft">você no quiz dela: <b>{status(mine)}</b> · ela no seu: <b>{status(hers)}</b></p>
                        </div>
                        <Link href={`/quiz/${f.slug}`} className="btn btn-soft btn-sm">jogar</Link>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </Card>

          <Card>
            <h2 className="font-display text-2xl">Histórico de respostas</h2>
            {(!attempts?.length && !subs?.length) ? <p className="mt-2 text-sm text-ink-soft">Seu histórico aparece aqui conforme você joga.</p> : (
              <ul className="mt-3 divide-y divide-line">
                {(subs ?? []).map((s) => (
                  <li key={`c${s.round_id}`} className="flex items-center gap-3 py-2.5 text-sm">
                    <span className="grid h-9 w-9 place-items-center rounded-full bg-lilac text-lg" aria-hidden>🔮</span>
                    <span className="flex-1"><b>Teste de compatibilidade</b><span className="block text-xs text-ink-soft">Rodada {roundById.get(s.round_id)?.number ?? "?"} · concluído em {fmtDate(s.completed_at)}</span></span>
                  </li>
                ))}
                {(attempts ?? []).map((a) => {
                  const t = byId.get(a.target_id);
                  return (
                    <li key={a.id} className="flex items-center gap-3 py-2.5 text-sm">
                      {t ? <Avatar m={t} size={36} /> : <span className="h-9 w-9" />}
                      <span className="flex-1"><b>Quiz da {t?.display_name ?? "amiga"}</b>
                        <span className="block text-xs text-ink-soft">Rodada {roundById.get(a.round_id)?.number ?? "?"} · {a.status === "completed" ? `concluído em ${fmtDate(a.completed_at)}` : `começado em ${fmtDate(a.started_at)}`}</span></span>
                      <span className={`chip ${a.status === "completed" ? "chip-ok" : "chip-lilac"}`}>{a.status === "completed" ? "enviado" : "em andamento"}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <div className="grid grid-cols-3 gap-3">
            <Link href="/meu-quiz" className="btn btn-soft flex-col !py-3 text-xs">📖<span>Meu quiz</span></Link>
            <Link href="/resultados" className="btn btn-soft flex-col !py-3 text-xs">💞<span>Meus resultados</span></Link>
            <Link href="/resultados#ranking" className="btn btn-soft flex-col !py-3 text-xs">📊<span>Meu ranking</span></Link>
          </div>
        </div>
      </div>
    </>
  );
}
