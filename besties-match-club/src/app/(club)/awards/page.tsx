import { getClub } from "@/lib/club";
import { getRoundResults, pickReleasedRound } from "@/lib/results";
import { awards } from "@/lib/scoring";
import { ACHIEVEMENTS, RESULT_BADGES, timeAgo } from "@/lib/catalog";
import { Avatar } from "@/components/avatar";
import { Card, Empty, PageTitle } from "@/components/ui";
import { RoundPicker } from "../ranking/round-picker";
import { AwardCard } from "./award-card";
import { resultBadges } from "./badges";

export const metadata = { title: "Friendship Awards" };

export default async function AwardsPage({ searchParams }: { searchParams: Promise<{ rodada?: string }> }) {
  const sp = await searchParams;
  const { group, members, supabase } = await getClub();
  if (group.settings.features?.awards === false) {
    return (<><PageTitle kicker="the friendship awards" title="Premiações" /><Empty emoji="🏆" title="Premiações desativadas">A Hay desativou essa área por enquanto.</Empty></>);
  }
  const { round, released } = await pickReleasedRound(sp.rodada);
  const c = round ? await getRoundResults(round.id) : null;
  const { data: stored } = await supabase.from("achievements").select("member_id, code, unlocked_at").order("unlocked_at", { ascending: false });
  const byId = new Map(members.map((m) => [m.id, m]));
  const list = c ? awards(c) : [];
  const badges = c ? resultBadges(c) : [];

  return (
    <>
      <PageTitle kicker="and the award goes to…" title="The Friendship Awards">
        Premiações automáticas a partir dos resultados reais. Só aparecem quando há dados suficientes para serem justas.
      </PageTitle>
      {round && <RoundPicker rounds={released} current={round.id} base="/awards" />}

      {!c ? (
        <Empty emoji="🏆" title="O tapete rosa ainda está sendo estendido">
          As premiações são entregues quando a Hay libera os resultados da rodada. Enquanto isso, olha as conquistas que já rolaram ali embaixo ♡
        </Empty>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((a, i) => (
            <AwardCard key={a.code} index={i} award={{ ...a, winners: a.winners.map((w) => w.map((id) => {
              const m = byId.get(id)!; return { id, display_name: m.display_name, emoji: m.emoji, color: m.color, avatar_path: m.avatar_path };
            })) }} />
          ))}
        </div>
      )}

      <section className="mt-10">
        <h2 className="font-display text-3xl text-ink">Conquistas desbloqueadas</h2>
        <p className="text-sm text-ink-soft">Ações reais de cada uma no clube{c ? ` + selos da Rodada ${round!.number}` : ""}.</p>
        {c && badges.length > 0 && (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {badges.map((b) => {
              const m = byId.get(b.member_id)!; const meta = RESULT_BADGES[b.code];
              return (
                <Card key={`${b.member_id}${b.code}`} className="!p-4" tape="rgba(242,201,76,.6)">
                  <div className="flex items-center gap-3">
                    <span className="sticker grid h-12 w-12 shrink-0 place-items-center text-2xl">{meta.emoji}</span>
                    <div className="min-w-0 flex-1"><p className="font-bold">{meta.title}</p><p className="text-xs text-ink-soft">{meta.desc}</p></div>
                    <Avatar m={m} size={34} />
                  </div>
                </Card>
              );
            })}
          </div>
        )}
        {stored?.length ? (
          <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {stored.map((s) => {
              const m = byId.get(s.member_id); const meta = ACHIEVEMENTS[s.code];
              if (!m || !meta) return null;
              return (
                <li key={`${s.member_id}${s.code}`} className="paper flex items-center gap-3 p-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-blush text-2xl" aria-hidden>{meta.emoji}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">{m.display_name} · {meta.title}</p>
                    <p className="truncate text-xs text-ink-soft">{meta.desc} · {timeAgo(s.unlocked_at)}</p>
                  </div>
                  <Avatar m={m} size={30} />
                </li>
              );
            })}
          </ul>
        ) : !badges.length && <p className="mt-4 text-sm text-ink-soft">Nenhuma conquista ainda. A primeira vem quando alguém publicar o quiz ♡</p>}
      </section>
    </>
  );
}
