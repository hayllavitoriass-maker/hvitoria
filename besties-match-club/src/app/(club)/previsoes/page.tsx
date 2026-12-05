import Link from "next/link";
import { getClub } from "@/lib/club";
import { getRoundResults, pickReleasedRound } from "@/lib/results";
import { fmtPct, round1 } from "@/lib/scoring";
import { isReleased } from "@/lib/types";
import { Avatar } from "@/components/avatar";
import { Heart } from "@/components/deco";
import { Card, Countdown, Empty, PageTitle } from "@/components/ui";
import { PredictionForm } from "./prediction-form";

export const metadata = { title: "Previsões" };

export default async function Page({ searchParams }: { searchParams: Promise<{ rodada?: string }> }) {
  const sp = await searchParams;
  const { me, members, friends, group, active, supabase } = await getClub();

  if (group.settings.features?.predictions === false) {
    return (
      <div>
        <PageTitle kicker="bola de cristal" title="Previsões" />
        <Empty emoji="🔮" title="Previsões desativadas">A Hay desligou as apostas por enquanto.</Empty>
      </div>
    );
  }

  // Antes da revelação: formulário de aposta
  if (active && !isReleased(active)) {
    const { data: mine } = await supabase.from("predictions").select("round_id, predicted_member_id, estimates, note")
      .eq("round_id", active.id).eq("member_id", me.id).maybeSingle();
    return (
      <div>
        <PageTitle kicker={`Rodada ${active.number} · bola de cristal`} title="Previsões">
          Antes da revelação, aposte em quem você acha que será seu maior match. Depois a gente compara com o resultado real.
        </PageTitle>
        {active.release_at && (
          <div className="mb-6 flex flex-col items-start gap-2">
            <p className="text-sm font-semibold text-ink-soft">As apostas fecham na revelação, em</p>
            <Countdown to={active.release_at} />
          </div>
        )}
        <PredictionForm
          friends={friends.map((f) => ({ id: f.id, slug: f.slug, display_name: f.display_name, nickname: f.nickname, emoji: f.emoji, color: f.color, avatar_path: f.avatar_path }))}
          initial={mine ? { predicted: mine.predicted_member_id as string, estimates: (mine.estimates ?? {}) as Record<string, number>, note: (mine.note as string | null) ?? "" } : null}
        />
        <p className="mt-6 text-center text-xs text-ink-soft">Sua aposta fica em segredo até os resultados saírem. ♡</p>
      </div>
    );
  }

  // Depois da revelação: previsão × realidade
  const { round, released } = await pickReleasedRound(sp.rodada);
  const c = round ? await getRoundResults(round.id) : null;
  if (!round || !c) {
    return (
      <div>
        <PageTitle kicker="bola de cristal" title="Previsões" />
        <Empty emoji="🔮" title="Nenhuma rodada aberta">Quando a Hay abrir uma nova rodada, as apostas voltam a valer.</Empty>
      </div>
    );
  }

  const byId = new Map(members.map((m) => [m.id, m]));
  const display = (id: string) => byId.get(id) ?? c.memberById.get(id);
  const tops = (id: string) => (c.rankings.get(id) ?? []).filter((m) => m.isTop && m.final != null).map((m) => m.friend);
  const mine = c.raw.predictions.find((p) => p.member_id === me.id);
  const myTops = tops(me.id);
  const hit = !!mine && myTops.includes(mine.predicted_member_id);
  const predicted = mine ? display(mine.predicted_member_id) : null;
  const others = c.raw.predictions.filter((p) => p.member_id !== me.id);
  const rows = friends.map((f) => {
    const est = mine?.estimates?.[f.id];
    const actual = c.matches.get(`${me.id}:${f.id}`)?.final ?? null;
    return { f, est: typeof est === "number" ? est : null, actual, delta: typeof est === "number" && actual != null ? round1(actual - est) : null };
  });

  return (
    <div>
      <PageTitle kicker={`Rodada ${round.number} · bola de cristal`} title="Previsões">
        As apostas estão fechadas. Hora de ver quem tem dom de vidente.
      </PageTitle>

      {released.length > 1 && (
        <nav aria-label="Escolher rodada" className="-mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none">
          {released.map((r) => (
            <Link key={r.id} href={`/previsoes?rodada=${r.number}`} aria-current={r.id === round.id ? "page" : undefined}
              className={`chip !px-4 !py-2 !text-sm ${r.id === round.id ? "" : "chip-cream"}`}>Rodada {r.number}</Link>
          ))}
        </nav>
      )}

      <Card tape className="text-center">
        {mine && predicted ? (
          <>
            <p className="kicker">sua aposta</p>
            <div className="mt-3 flex items-center justify-center gap-4">
              <Avatar m={predicted} size={72} />
              <div className="text-left">
                <p className="font-display text-2xl leading-none">{predicted.display_name} {predicted.emoji}</p>
                {mine.note && <p className="font-hand mt-1 text-xl text-ink-soft">“{mine.note}”</p>}
              </div>
            </div>
            <p className={`font-display mt-5 text-[1.9rem] leading-none ${hit ? "text-cherry" : "text-grape"}`}>
              {hit ? "Acertou! Vidente oficial 🔮" : myTops.length ? "Quase! O destino tinha outros planos" : "Ainda sem match definido"}
            </p>
            {myTops.length > 0 && (
              <p className="mt-2 text-sm text-ink-soft">
                Seu maior match: <b>{myTops.map((id) => display(id)?.display_name).join(" & ")}</b>
              </p>
            )}
          </>
        ) : (
          <>
            <p className="text-4xl">🙈</p>
            <p className="font-display mt-2 text-2xl">Você não apostou nesta rodada</p>
            <p className="mt-1 text-sm text-ink-soft">Na próxima, não esquece de registrar seu palpite antes da revelação.</p>
          </>
        )}
      </Card>

      {rows.some((r) => r.est != null) && (
        <Card className="mt-6">
          <h2 className="font-display text-xl">Sua estimativa × o resultado real</h2>
          <ul className="mt-4 space-y-3">
            {rows.map(({ f, est, actual, delta }) => (
              <li key={f.id} className="flex items-center gap-3">
                <Avatar m={f} size={40} />
                <span className="flex-1">
                  <span className="block font-bold">{f.display_name}</span>
                  <span className="block text-xs text-ink-soft">palpite {est == null ? "—" : `${est}%`} · real {fmtPct(actual)}</span>
                </span>
                {delta != null && (
                  <span className={`chip ${delta >= 0 ? "chip-ok" : "chip-lilac"}`}>{delta >= 0 ? "+" : ""}{delta.toLocaleString("pt-BR")}</span>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <section className="mt-8">
        <h2 className="font-display text-2xl">As apostas das meninas</h2>
        {others.length ? (
          <ul className="mt-4 grid gap-4 sm:grid-cols-2">
            {others.map((p, i) => {
              const who = display(p.member_id); const bet = display(p.predicted_member_id);
              if (!who || !bet) return null;
              const ok = tops(p.member_id).includes(p.predicted_member_id);
              return (
                <li key={p.member_id} className="paper p-4" style={{ rotate: `${i % 2 ? 1 : -1}deg` }}>
                  <span className="tape" style={{ ["--tape" as string]: `color-mix(in srgb, ${who.color} 55%, transparent)` }} />
                  <div className="flex items-center gap-3">
                    <Avatar m={who} size={44} />
                    <Heart size={18} color={ok ? "#D43C60" : "#D6C2F3"} />
                    <Avatar m={bet} size={44} />
                    <span className="flex-1 text-sm"><b>{who.display_name}</b> apostou em <b>{bet.display_name}</b></span>
                  </div>
                  {p.note && <p className="font-hand mt-2 text-xl text-ink-soft">“{p.note}”</p>}
                  <p className={`mt-2 text-xs font-bold ${ok ? "text-cherry" : "text-ink-soft"}`}>{ok ? "acertou em cheio 🔮" : "o resultado foi outro"}</p>
                </li>
              );
            })}
          </ul>
        ) : <p className="mt-2 text-sm text-ink-soft">Ninguém mais apostou nesta rodada.</p>}
      </section>
    </div>
  );
}
