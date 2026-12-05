import { roundLabel } from "@/lib/types";
import Link from "next/link";
import { getClub } from "@/lib/club";
import { getRoundResults, pickReleasedRound } from "@/lib/results";
import { accuracyRanking, fmtPct, pairs, popularAnswers, quizQuestionStats } from "@/lib/scoring";
import { Avatar } from "@/components/avatar";
import { Heart } from "@/components/deco";
import { Bar, Card, Empty, PageTitle, Provisional } from "@/components/ui";
import { RoundPicker } from "./round-picker";

export const metadata = { title: "Ranking geral" };

const MEDALS = ["🥇", "🥈", "🥉"];

export default async function RankingPage({ searchParams }: { searchParams: Promise<{ rodada?: string }> }) {
  const sp = await searchParams;
  const { members, me } = await getClub();
  const { round, released } = await pickReleasedRound(sp.rodada);
  const c = round ? await getRoundResults(round.id) : null;

  if (!round || !c) {
    return (
      <>
        <PageTitle kicker="the leaderboard" title="Ranking geral" />
        <Empty emoji="📊" title="O placar ainda está lacrado">
          O ranking do grupo aparece assim que a Hay liberar os resultados da rodada. Até lá, ninguém espia nada ♡
        </Empty>
      </>
    );
  }

  const byId = c.memberById;
  const acc = accuracyRanking(c);
  const P = pairs(c);
  const popular = popularAnswers(c, 6);
  const stats = quizQuestionStats(c).filter((s) => s.guesses >= 2);
  const easiest = [...stats].sort((a, b) => b.avg - a.avg || b.guesses - a.guesses).slice(0, 5);
  const surprising = [...stats].sort((a, b) => a.avg - b.avg || b.guesses - a.guesses).slice(0, 5);
  const ms = c.members;
  const name = (id: string) => byId.get(id)?.display_name ?? "?";

  return (
    <>
      <PageTitle kicker="the leaderboard" title="Ranking geral">
        {roundLabel(round)}. Tudo calculado a partir das respostas reais. É só um jogo, a amizade não cabe numa planilha ♡
      </PageTitle>
      <RoundPicker rounds={released} current={round.id} base="/ranking" />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* acertos */}
        <Card tape>
          <h2 className="font-display text-2xl">Ranking de acertos</h2>
          <p className="mt-1 text-sm text-ink-soft">Percentual médio nos quizzes concluídos das amigas.</p>
          <ol className="mt-4 space-y-3">
            {acc.map((a, i) => {
              const m = byId.get(a.member)!;
              return (
                <li key={a.member} className="flex items-center gap-3">
                  <span className="w-7 text-center text-xl" aria-hidden>{a.percent != null ? MEDALS[i] ?? `${i + 1}º` : "·"}</span>
                  <Avatar m={m} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center justify-between gap-2 text-[15px] font-bold">
                      <span className="truncate">{m.display_name}{m.id === me.id && <span className="font-hand ml-1 text-lg font-normal text-grape">você</span>}</span>
                      <span className="font-display text-lg text-cherry">{fmtPct(a.percent)}</span>
                    </p>
                    <Bar value={a.percent} color={`linear-gradient(90deg, ${m.color}, var(--color-grape))`} delay={i * .08} label={`Acertos de ${m.display_name}`} />
                    <p className="mt-1 text-xs text-ink-soft">{a.correct} acertos em cheio · {a.quizzesDone}/{a.others} quizzes concluídos</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </Card>

        {/* matriz */}
        <Card tape="rgba(249,212,229,.85)">
          <h2 className="font-display text-2xl">Matriz de compatibilidade</h2>
          <p className="mt-1 text-sm text-ink-soft">Linha = quem olha, coluna = a amiga. Quanto mais rosa, maior o match.</p>
          <div className="mt-4 overflow-x-auto scrollbar-none">
            <table className="mx-auto border-separate" style={{ borderSpacing: 4 }}>
              <thead>
                <tr>
                  <th className="sr-only">Quem olha</th>
                  {ms.map((m) => (
                    <th key={m.id} scope="col" className="p-0"><span className="sr-only">{m.display_name}</span><Avatar m={m} size={30} className="mx-auto" /></th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ms.map((row) => (
                  <tr key={row.id}>
                    <th scope="row" className="p-0 pr-1"><span className="sr-only">{row.display_name}</span><Avatar m={row} size={30} /></th>
                    {ms.map((col) => {
                      if (row.id === col.id) {
                        return <td key={col.id} className="h-12 w-12 rounded-xl text-center text-lg" style={{ background: `color-mix(in srgb, ${row.color} 22%, #fff)` }} aria-label={row.display_name}>{row.emoji}</td>;
                      }
                      const m = c.matches.get(`${row.id}:${col.id}`)!;
                      const v = m.final;
                      const t = v == null ? 0 : Math.max(.08, v / 100);
                      return (
                        <td key={col.id} className="relative h-12 w-12 rounded-xl text-center text-[12px] font-black tabular-nums"
                          style={{ background: v == null ? "#f7eef3" : `color-mix(in srgb, #EB76AD ${Math.round(t * 85)}%, #EDE4FA)`, color: t > .55 ? "#fff" : "#3B2440" }}
                          title={`${row.display_name} → ${col.display_name}: ${fmtPct(v)}${m.definitive ? "" : " (provisório)"}`}>
                          {v == null ? "—" : Math.round(v)}
                          {!m.definitive && v != null && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-grape ring-1 ring-white" aria-label="provisório" />}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 flex items-center gap-2 text-xs text-ink-soft"><span className="h-2 w-2 rounded-full bg-grape" /> resultado provisório (ainda faltam respostas)</p>
        </Card>
      </div>

      {/* duplas */}
      <Card className="mt-5">
        <h2 className="font-display text-2xl">As {P.length} combinações de duplas</h2>
        <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {P.map((p, i) => {
            const a = byId.get(p.a)!, b = byId.get(p.b)!;
            return (
              <li key={`${p.a}${p.b}`} className="rounded-2xl border border-line bg-white p-3">
                <div className="flex items-center gap-2">
                  <span className="flex items-center"><Avatar m={a} size={34} /><Avatar m={b} size={34} className="-ml-2" /></span>
                  <span className="flex-1 text-[15px] font-bold">{a.display_name} + {b.display_name}</span>
                  {p.mutual && <span className="chip" title="Uma é o maior match da outra">🫶 recíproco</span>}
                  <span className="font-display text-xl text-cherry">{fmtPct(p.final)}</span>
                </div>
                <div className="mt-2"><Bar value={p.final} delay={i * .05} label={`Match ${a.display_name} e ${b.display_name}`} /></div>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink-soft">
                  <span>afinidade {fmtPct(p.affinity)}</span><span>·</span><span>conhecimento mútuo {fmtPct(p.mutualKnowledge)}</span>
                  <Provisional show={!p.definitive} />
                </div>
              </li>
            );
          })}
        </ul>
      </Card>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card tape="rgba(214,194,243,.8)">
          <h2 className="font-display text-xl">Respostas mais populares</h2>
          {popular.length ? (
            <ul className="mt-3 space-y-3">
              {popular.map((p) => (
                <li key={p.question_id}>
                  <p className="text-xs font-semibold text-ink-soft">{p.prompt}</p>
                  <p className="font-hand text-2xl leading-tight text-ink">“{p.answer}”</p>
                  <p className="mt-0.5 flex items-center gap-2 text-xs text-ink-soft">
                    <span className="flex">{p.members.map((id, i) => <Avatar key={id} m={byId.get(id)!} size={20} className={i ? "-ml-1.5" : ""} />)}</span>
                    {p.votes} de {p.total}
                  </p>
                </li>
              ))}
            </ul>
          ) : <p className="mt-2 text-sm text-ink-soft">Ainda não há respostas em comum suficientes.</p>}
        </Card>

        <Card>
          <h2 className="font-display text-xl">Perguntas com mais acertos</h2>
          <QuestionList list={easiest} name={name} byId={byId} tone="ok" />
        </Card>

        <Card>
          <h2 className="font-display text-xl">Perguntas que mais surpreenderam</h2>
          <p className="text-xs text-ink-soft">As que quase ninguém acertou.</p>
          <QuestionList list={surprising} name={name} byId={byId} tone="wow" />
        </Card>
      </div>

      <p className="mt-8 flex items-center justify-center gap-2 text-sm text-ink-soft">
        <Heart size={16} /> Quer ver o seu match em detalhes? <Link href={`/resultados?rodada=${round.number}`} className="font-bold text-cherry underline-offset-4 hover:underline">Meus resultados</Link>
      </p>
    </>
  );
}

function QuestionList({ list, name, byId, tone }: {
  list: { origin_id: string; prompt: string; owner: string; avg: number; guesses: number }[];
  name: (id: string) => string; byId: Map<string, Parameters<typeof Avatar>[0]["m"]>; tone: "ok" | "wow";
}) {
  if (!list.length) return <p className="mt-2 text-sm text-ink-soft">Precisa de pelo menos dois palpites por pergunta.</p>;
  return (
    <ul className="mt-3 space-y-3">
      {list.map((q) => (
        <li key={q.origin_id} className="flex items-start gap-3">
          <Avatar m={byId.get(q.owner)!} size={30} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold leading-snug">{q.prompt}</p>
            <p className="text-xs text-ink-soft">quiz da {name(q.owner)} · {q.guesses} palpites</p>
          </div>
          <span className={`chip ${tone === "ok" ? "chip-ok" : ""}`}>{fmtPct(q.avg)}</span>
        </li>
      ))}
    </ul>
  );
}
