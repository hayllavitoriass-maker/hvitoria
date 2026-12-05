import { getClub } from "@/lib/club";
import type { NotificationRow } from "@/lib/types";
import { PageTitle } from "@/components/ui";
import { NotificationList } from "./list";

export const metadata = { title: "Notificações" };

export default async function NotificationsPage() {
  const { supabase, members } = await getClub();
  const { data } = await supabase.from("notifications").select("id, actor_id, type, payload, created_at, read_at")
    .order("created_at", { ascending: false }).limit(100);
  return (
    <>
      <PageTitle kicker="psiu, novidades" title="Notificações">Tudo o que aconteceu de verdade no clube, em tempo real.</PageTitle>
      <NotificationList items={(data ?? []) as NotificationRow[]} members={members} />
    </>
  );
}
