import { getClub } from "@/lib/club";
import { Empty, PageTitle } from "@/components/ui";
import { MuralBoard, type MemoryView } from "./board";

export const metadata = { title: "Mural de memórias" };

export default async function MuralPage() {
  const { supabase, me, members, group, isAdmin } = await getClub();
  if (group.settings.features?.memories === false) {
    return (<><PageTitle kicker="our memories" title="Mural de memórias" /><Empty emoji="🖼️" title="Mural desativado">A Hay desativou essa área por enquanto.</Empty></>);
  }
  const { data } = await supabase.from("memories")
    .select("id, author_id, kind, body, image_path, color, tilt, created_at, memory_hearts(member_id)")
    .order("created_at", { ascending: false }).limit(200);
  const memories: MemoryView[] = (data ?? []).map((m) => ({
    id: m.id, author_id: m.author_id, kind: m.kind, body: m.body, image_path: m.image_path, color: m.color, tilt: Number(m.tilt),
    created_at: m.created_at, hearts: ((m.memory_hearts as { member_id: string }[] | null) ?? []).map((h) => h.member_id),
  }));
  return (
    <>
      <PageTitle kicker="our memories ♡" title="Mural de memórias">
        Fotos, recadinhos e momentos que a gente quer guardar pra sempre. Só nós cinco vemos.
      </PageTitle>
      <MuralBoard memories={memories} me={me} members={members} groupId={group.id} isAdmin={isAdmin} />
    </>
  );
}
