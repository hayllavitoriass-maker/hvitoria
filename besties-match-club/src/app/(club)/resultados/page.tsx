import Link from "next/link";
import { getClub, getProgress } from "@/lib/club";
import { getRoundResults, pickReleasedRound } from "@/lib/results";
import { isReleased, roundLabel } from "@/lib/types";
import { Envelope, Heart, Lock } from "@/components/deco";
import { IconArrow, IconCheck } from "@/components/icons";
import { Card, Countdown, Empty, PageTitle } from "@/components/ui";
import { HistoryChart, type HistoryData } from "./history-chart";
import { ResultsView } from "./results-view";
import { memberVM, rankingVM } from "./vm";

export const metadata = { title: "Meus resultados" };

export default async function Page({ searchParams }: { searchParams: Promise<{ rodada?: string }> }) {
  const sp = await searchParams;
  const { me, members, friends, group, active } = await getClub();
  const { round, released } = await pickReleasedRound(sp.rodada);
  const c = round ? await getRoundResults(round.id) : null;

  if (!round || !c) return <Waiting />;

  const texts = group.settings.texts ?? {};
  const meVM = c.memberById.has(me.id) ? memberVM(c, members, me.id)
    : { id: me.id, slug: me.slug, display_name: me.display_name, nickname: me.nickname, emoji: me.emoji, color: me.color, avatar_path: me.avatar_path };
  const ranking = rankingVM(c, members, me.id);

  // histórico: até 8 rodadas liberadas, da mais antiga para a mais nova
  const hist = released.slice(0, 8).reverse();
  const histResults = await Promise.all(hist.map((r) => getRoundResults(r.id)));
  const history: HistoryData = {
    rounds: hist.map((r) => ({ number: r.number, title: r.title })),
    series: friends.map((f) => ({
      friend: { id: f.id, slug: f.slug, display_name: f.display_name, nickname: f.nickname, emoji: f.emoji, color: f.color, avatar_path: f.avatar_path },
      values: histResults.map((hc) => hc?.matches.get(`${me.id}:${f.id}`)?.final ?? null),
    })),
  };
  const reviewable = c.raw.quiz_attempts.filter((a) => a.guesser_id === me.id)
    .map((a) => members.find((m) => m.id === a.target_id)).filter((m): m is NonNullable<typeof m> => !!m);

  const extras = (
    <>
      {history.rounds.length >= 2 && (
        <Card tape="rgba(214,194,243,.8)">
          <p className="kicker">rodada a rodada</p>
          <h2 className="font-display text-xl">Compatibilidade ao longo do tempo</h2>
          <div className="mt-3"><HistoryChart data={history} /></div>
        </Card>
      )}
      {reviewable.length > 0 && (
        <Card>
          <h2 className="font-display text-xl">Rever minhas respostas</h2>
          <p className="mt-1 text-sm text-ink-soft">Agora que os resultados saíram, dá pra ver o gabarito de cada quiz que você respondeu.</p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {reviewable.map((f) => (
              <li key={f.id}>
                <Link href={`/quiz/${f.slug}?revisar=1`} className="flex items-center justify-between rounded-2xl border border-line bg-white px-4 py-3 font-semibold transition hover:border-bubblegum">
                  <span>Quiz da {f.display_name} {f.emoji}</span><IconArrow width={18} height={18} className="text-ink-soft" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Card>
        <h2 className="font-display text-xl">Veja também</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href={`/ranking?rodada=${round.number}`} className="btn btn-soft btn-sm">📊 Ranking geral</Link>
          <Link href="/universo" className="btn btn-soft btn-sm">🌌 Mapa da amizade</Link>
          <Link href="/awards" className="btn btn-soft btn-sm">🏆 Friendship Awards</Link>
          <Link href="/previsoes" className="btn btn-soft btn-sm">🔮 Previsões</Link>
        </div>
      </Card>
    </>
  );

  return (
    <div>
      <PageTitle kicker={roundLabel(round)} title="Meus resultados">
        {round.status === "closed" ? "Rodada encerrada: estes resultados estão congelados." : "Resultados ao vivo: atualizam conforme as meninas terminam."}
      </PageTitle>

      {released.length > 1 && (
        <nav aria-label="Escolher rodada" className="-mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none">
          {released.map((r) => (
            <Link key={r.id} href={`/resultados?rodada=${r.number}`} aria-current={r.id === round.id ? "page" : undefined}
              className={`chip !px-4 !py-2 !text-sm ${r.id === round.id ? "" : "chip-cream"}`}>
              Rodada {r.number}{r.archived ? " · arquivo" : ""}
            </Link>
          ))}
        </nav>
      )}

      {!c.memberById.has(me.id) ? (
        <Empty emoji="🗂️" title="Você não participou desta rodada">Escolha outra rodada acima para ver seus resultados.</Empty>
      ) : (
        <ResultsView me={meVM} ranking={ranking} roundId={round.id} roundNumber={round.number}
          intro={texts.reveal_intro ?? "The results are in…"} question={texts.reveal_question ?? "Será que sua bestie match é quem você imagina?"}
          groupName={group.name} slogan={group.slogan} extras={extras} />
      )}

      {active && active.id !== round.id && !isReleased(active) && (
        <p className="mt-8 text-center text-sm text-ink-soft">A Rodada {active.number} está acontecendo agora. <Link href="/" className="font-bold text-cherry underline-offset-4 hover:underline">Ver meu checklist</Link></p>
      )}
    </div>
  );
}

/** Tela de espera: nenhum resultado vaza antes da liberação. */
async function Waiting() {
  const { me, friends, active, group } = await getClub();
  const progress = active ? await getProgress(active.id) : null;
  const myP = progress?.members.find((x) => x.member_id === me.id);
  const pairs = progress?.pairs ?? [];
  const done = friends.filter((f) => pairs.some((p) => p.guesser_id === me.id && p.target_id === f.id && p.status === "completed")).length;
  const ready = progress ? progress.members.filter((m) => m.compat_submitted
    && pairs.filter((p) => p.guesser_id === m.member_id && p.status === "completed").length >= friends.length).length : 0;
  const tasks = [
    { ok: !!myP?.quiz_version, label: "Publicar o seu quiz", href: "/meu-quiz" },
    { ok: done >= friends.length, label: `Responder os quizzes das meninas (${done}/${friends.length})`, href: "/quiz" },
    { ok: !!myP?.compat_submitted, label: "Concluir o teste de compatibilidade", href: "/compatibilidade" },
    ...(group.settings.features?.predictions !== false ? [{ ok: !!myP?.predicted, label: "Apostar no seu maior match", href: "/previsoes" }] : []),
  ];

  return (
    <div>
      <PageTitle kicker="shhh… ainda é segredo" title="Meus resultados" />
      <div className="paper paper-grid relative overflow-hidden px-6 pb-8 pt-10 text-center">
        <span className="tape" />
        <div className="relative mx-auto w-fit">
          <Envelope size={180} color="#F9D4E5" />
          <Lock size={40} className="absolute -right-3 -top-3 rotate-12" />
        </div>
        <h2 className="font-display mt-4 text-[2rem] leading-none text-cherry">O envelope ainda está lacrado</h2>
        {active?.release_at ? (
          <div className="mt-4 flex flex-col items-center gap-2">
            <p className="text-sm font-semibold text-ink-soft">A revelação acontece em</p>
            <Countdown to={active.release_at} />
          </div>
        ) : (
          <p className="mx-auto mt-3 max-w-sm text-ink-soft">
            {active ? "A Hay libera os resultados quando todas estiverem prontas. Enquanto isso, capricha nas respostas ♡" : "Nenhuma rodada aberta no momento."}
          </p>
        )}
        {progress && (
          <p className="font-hand mt-4 text-2xl text-ink">{ready} de {friends.length + 1} prontas para descobrir o match <Heart size={18} className="inline" /></p>
        )}
      </div>

      {active && (
        <Card className="mt-6">
          <h2 className="font-display text-xl">Seu checklist da Rodada {active.number}</h2>
          <ul className="mt-3 space-y-2.5">
            {tasks.map((t) => (
              <li key={t.href}>
                <Link href={t.href} className="flex items-center gap-3 rounded-2xl border border-line bg-white px-3 py-3 transition hover:border-bubblegum">
                  <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 ${t.ok ? "border-transparent bg-bubblegum text-white" : "border-line text-transparent"}`}>
                    <IconCheck width={18} height={18} />
                  </span>
                  <span className={`flex-1 text-[15px] font-semibold ${t.ok ? "text-ink-soft line-through decoration-bubblegum/60" : ""}`}>{t.label}</span>
                  <IconArrow width={18} height={18} className="text-ink-soft" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
