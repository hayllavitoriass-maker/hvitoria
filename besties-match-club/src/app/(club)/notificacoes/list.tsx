"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { notificationText, timeAgo } from "@/lib/catalog";
import type { Member, NotificationRow } from "@/lib/types";
import { Avatar } from "@/components/avatar";
import { Envelope } from "@/components/deco";
import { errMsg, usePrefs } from "@/components/providers";

export function NotificationList({ items, members }: { items: NotificationRow[]; members: Member[] }) {
  const router = useRouter();
  const { toast, sfx } = usePrefs();
  const byId = new Map(members.map((m) => [m.id, m]));
  const [list, setList] = useState(items);
  const [lastServer, setLastServer] = useState(items);
  if (lastServer !== items) { setLastServer(items); setList(items); }
  const unread = list.filter((n) => !n.read_at).length;
  const read = list.length - unread;

  async function markRead(ids: string[]) {
    if (!ids.length) return;
    const now = new Date().toISOString();
    setList((l) => l.map((n) => (ids.includes(n.id) ? { ...n, read_at: n.read_at ?? now } : n)));
    const { error } = await supabaseBrowser().from("notifications").update({ read_at: now }).in("id", ids);
    if (error) toast(errMsg(error), { tone: "error" });
    router.refresh();
  }

  async function clearRead() {
    const ids = list.filter((n) => n.read_at).map((n) => n.id);
    if (!ids.length) return;
    setList((l) => l.filter((n) => !n.read_at));
    const { error } = await supabaseBrowser().from("notifications").delete().in("id", ids);
    if (error) toast(errMsg(error), { tone: "error" });
    else sfx("whoosh");
    router.refresh();
  }

  if (!list.length) {
    return (
      <div className="paper paper-grid py-12 text-center">
        <Envelope size={120} className="mx-auto" />
        <p className="font-display mt-3 text-2xl text-cherry">Caixinha vazia</p>
        <p className="mt-1 text-ink-soft">Quando alguém responder seu quiz ou postar no mural, chega aqui.</p>
      </div>
    );
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="chip">{unread} não lida{unread === 1 ? "" : "s"}</span>
        <div className="ml-auto flex gap-2">
          {unread > 0 && <button className="btn btn-soft btn-sm" onClick={() => { sfx("select"); void markRead(list.filter((n) => !n.read_at).map((n) => n.id)); }}>Marcar todas como lidas</button>}
          {read > 0 && <button className="btn btn-ghost btn-sm" onClick={clearRead}>Limpar lidas</button>}
        </div>
      </div>
      <ul className="space-y-2.5">
        <AnimatePresence initial={false}>
          {list.map((n, i) => {
            const actor = n.actor_id ? byId.get(n.actor_id) : undefined;
            const t = notificationText(n.type, actor, n.payload ?? {});
            return (
              <motion.li key={n.id} layout initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30 }} transition={{ delay: Math.min(i, 10) * .02 }}>
                <Link href={t.href} onClick={() => { if (!n.read_at) void markRead([n.id]); }}
                  className={`flex items-center gap-3 rounded-2xl border px-3 py-3 transition ${n.read_at ? "border-line bg-white/70" : "border-bubblegum/50 bg-white shadow-[var(--shadow-paper)]"}`}>
                  <span className="relative">
                    {actor ? <Avatar m={actor} size={42} /> : <span className="grid h-[42px] w-[42px] place-items-center rounded-full bg-blush text-xl">{t.emoji}</span>}
                    {actor && <span className="absolute -bottom-1 -right-1 text-base" aria-hidden>{t.emoji}</span>}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-[15px] leading-snug ${n.read_at ? "text-ink-soft" : "font-bold text-ink"}`}>{t.text}</span>
                    <span className="text-xs text-ink-soft">{timeAgo(n.created_at)}</span>
                  </span>
                  {!n.read_at && <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-cherry" aria-label="não lida" />}
                </Link>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
    </>
  );
}
