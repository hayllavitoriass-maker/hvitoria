import { getClub } from "@/lib/club";
import { getRoundResults, pickReleasedRound } from "@/lib/results";
import { pairs } from "@/lib/scoring";
import { Empty, PageTitle } from "@/components/ui";
import { RoundPicker } from "../ranking/round-picker";
import { Constellation, type UniversePair } from "./constellation";

export const metadata = { title: "Our Friendship Universe" };

export default async function UniversePage({ searchParams }: { searchParams: Promise<{ rodada?: string }> }) {
  const sp = await searchParams;
  const { members, group, me } = await getClub();
  if (group.settings.features?.universe === false) {
    return (<><PageTitle kicker="our friendship universe" title="Mapa da amizade" /><Empty emoji="🌌" title="Mapa desativado">A Hay desativou essa área por enquanto.</Empty></>);
  }
  const { round, released } = await pickReleasedRound(sp.rodada);
  const c = round ? await getRoundResults(round.id) : null;

  const nodes = (c?.members ?? members).map((m) => ({ id: m.id, slug: m.slug, display_name: m.display_name, emoji: m.emoji, color: m.color, avatar_path: m.avatar_path }));
  let data: UniversePair[] | null = null;
  if (c) {
    data = pairs(c).map((p) => {
      const ab = c.matches.get(`${p.a}:${p.b}`)!;
      return {
        a: p.a, b: p.b, final: p.final, affinity: p.affinity, definitive: p.definitive, mutual: p.mutual,
        aKnowsB: ab.viewerKnowsFriend.percent, bKnowsA: ab.friendKnowsViewer.percent,
        shared: ab.affinity.shared.slice(0, 3).map((s) => ({ prompt: s.prompt, answer: s.answer })),
      };
    });
  }

  return (
    <>
      <PageTitle kicker="our friendship universe" title="Mapa da amizade">
        Cada estrela é uma de nós. Quanto mais brilhante a linha, maior a compatibilidade calculada entre a dupla. Toque numa conexão para ver os detalhes.
      </PageTitle>
      {round && <RoundPicker rounds={released} current={round.id} base="/universo" />}
      <Constellation nodes={nodes} pairs={data} meId={me.id} roundNumber={round?.number ?? null} />
    </>
  );
}
