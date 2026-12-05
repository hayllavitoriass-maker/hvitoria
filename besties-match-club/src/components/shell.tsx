"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { notificationText } from "@/lib/catalog";
import { vibrate } from "@/lib/sound";
import { Avatar, type AvatarMember } from "./avatar";
import { Heart } from "./deco";
import { IconBell, IconEnvelope, IconHearts, IconHome, IconMatch, IconMore, IconMusic, IconSound } from "./icons";
import { usePrefs } from "./providers";

const PRIMARY = [
  { href: "/", label: "Início", Icon: IconHome },
  { href: "/quiz", label: "Quizzes", Icon: IconEnvelope },
  { href: "/compatibilidade", label: "Teste", Icon: IconHearts },
  { href: "/resultados", label: "Match", Icon: IconMatch },
];

export interface ShellMember extends AvatarMember { id: string; slug: string }

export function Shell({ me, members, unread, isAdmin, features, children }: {
  me: ShellMember; members: ShellMember[]; unread: number; isAdmin: boolean;
  features: { predictions: boolean; memories: boolean; universe: boolean; awards: boolean };
  children: React.ReactNode;
}) {
  const path = usePathname();
  const router = useRouter();
  const { prefs, setPref, sfx, toast, features: f } = usePrefs();
  const [more, setMore] = useState(false);
  const [count, setCount] = useState(unread);
  useEffect(() => setCount(unread), [unread]);
  useEffect(() => setMore(false), [path]);

  // Tempo real: novas notificações chegam em todos os dispositivos
  useEffect(() => {
    const sb = supabaseBrowser();
    const ch = sb.channel(`notif:${me.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `recipient_id=eq.${me.id}` }, (msg: { new: unknown }) => {
        const n = msg.new as { actor_id: string | null; type: string; payload: Record<string, unknown> };
        const actor = members.find((m) => m.id === n.actor_id);
        const t = notificationText(n.type, actor, n.payload ?? {});
        setCount((c) => c + 1);
        toast(t.text, { emoji: t.emoji });
        sfx("pop"); vibrate(10);
        router.refresh();
      })
      .subscribe();
    const onVis = () => { if (document.visibilityState === "visible") router.refresh(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { void sb.removeChannel(ch); document.removeEventListener("visibilitychange", onVis); };
  }, [me.id, members, router, sfx, toast]);

  const moreLinks = [
    { href: "/perfil", label: "Meu perfil", emoji: "🪞" },
    { href: "/meu-quiz", label: "Meu quiz", emoji: "📖" },
    features.predictions && { href: "/previsoes", label: "Previsões", emoji: "🔮" },
    { href: "/ranking", label: "Ranking geral", emoji: "📊" },
    features.universe && { href: "/universo", label: "Mapa da amizade", emoji: "🌌" },
    features.awards && { href: "/awards", label: "Friendship Awards", emoji: "🏆" },
    features.memories && { href: "/mural", label: "Mural de memórias", emoji: "🖼️" },
    { href: "/notificacoes", label: "Notificações", emoji: "🔔" },
    { href: "/configuracoes", label: "Configurações", emoji: "⚙️" },
    isAdmin && { href: "/admin", label: "Painel da Hay", emoji: "👑" },
  ].filter(Boolean) as { href: string; label: string; emoji: string }[];

  const isActive = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  return (
    <div className="min-h-dvh">
      <header className="pt-safe sticky top-0 z-40 border-b border-white/60 bg-[color-mix(in_srgb,var(--paper)_82%,transparent)] backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-2 px-4">
          <Link href="/" className="flex items-center gap-1.5" aria-label="Besties Match Club, início">
            <Heart size={22} color="var(--accent)" />
            <span className="font-display text-[1.15rem] text-cherry">Besties<span className="text-ink"> Match Club</span></span>
          </Link>
          <nav className="ml-6 hidden items-center gap-1 lg:flex" aria-label="Principal">
            {[...PRIMARY, { href: "/meu-quiz", label: "Meu quiz" }, { href: "/ranking", label: "Ranking" }].map((l) => (
              <Link key={l.href} href={l.href} className={`rounded-full px-3 py-1.5 text-sm font-semibold transition ${isActive(l.href) ? "bg-blush text-cherry" : "text-ink-soft hover:text-ink"}`}>
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            {f.music && (
              <button className="btn-ghost btn grid h-10 w-10 place-items-center !p-0" onClick={() => { setPref("music", !prefs.music); sfx("select"); }}
                aria-pressed={prefs.music} aria-label={prefs.music ? "Desligar música" : "Ligar música"}>
                <IconMusic active={prefs.music} width={22} height={22} />
              </button>
            )}
            {f.sounds && (
              <button className="btn-ghost btn hidden h-10 w-10 place-items-center !p-0 sm:grid" onClick={() => { setPref("sounds", !prefs.sounds); }}
                aria-pressed={prefs.sounds} aria-label={prefs.sounds ? "Desligar sons" : "Ligar sons"}>
                <IconSound active={prefs.sounds} width={22} height={22} />
              </button>
            )}
            <Link href="/notificacoes" className="relative grid h-10 w-10 place-items-center rounded-full text-ink-soft" aria-label={`Notificações${count ? `, ${count} novas` : ""}`}>
              <IconBell width={23} height={23} />
              {count > 0 && (
                <span className="absolute right-0.5 top-0.5 grid min-w-[18px] place-items-center rounded-full bg-cherry px-1 text-[10px] font-black leading-[18px] text-white">{count > 9 ? "9+" : count}</span>
              )}
            </Link>
            <Link href="/perfil" className="ml-1" aria-label="Meu perfil"><Avatar m={me} size={32} /></Link>
          </div>
        </div>
      </header>

      <main className="pb-nav mx-auto max-w-5xl px-4 pt-5 lg:pb-16">{children}</main>

      {/* barra inferior (celular) */}
      <nav aria-label="Navegação" className="fixed inset-x-0 bottom-0 z-40 lg:hidden" style={{ paddingBottom: "max(var(--safe-bottom), 10px)" }}>
        <div className="mx-auto flex max-w-md items-stretch justify-around gap-1 rounded-[26px] border border-white bg-white/90 px-2 py-1.5 shadow-[0_10px_40px_-12px_rgba(120,50,100,.45)] backdrop-blur-xl"
          style={{ marginInline: 12 }}>
          {PRIMARY.map(({ href, label, Icon }) => {
            const a = isActive(href);
            return (
              <Link key={href} href={href} onClick={() => { sfx("tick"); vibrate(6); }} aria-current={a ? "page" : undefined}
                className={`relative flex min-h-[54px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-bold transition ${a ? "text-cherry" : "text-ink-soft"}`}>
                {a && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-2xl bg-blush/70" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
                <Icon active={a} className="relative" />
                <span className="relative">{label}</span>
              </Link>
            );
          })}
          <button onClick={() => { setMore(true); sfx("select"); }} aria-expanded={more} aria-haspopup="dialog"
            className={`relative flex min-h-[54px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-bold ${more ? "text-cherry" : "text-ink-soft"}`}>
            <IconMore active={more} />
            <span>Mais</span>
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {more && (
          <>
            <motion.div className="fixed inset-0 z-50 bg-ink/30 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMore(false)} />
            <motion.div role="dialog" aria-modal="true" aria-label="Mais páginas"
              className="paper paper-grid fixed inset-x-0 bottom-0 z-50 rounded-b-none px-5 pt-4"
              style={{ paddingBottom: "calc(var(--safe-bottom) + 20px)" }}
              initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ type: "spring", stiffness: 380, damping: 36 }}
              drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: .6 }}
              onDragEnd={(_, i) => { if (i.offset.y > 80) setMore(false); }}>
              <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-line" />
              <p className="kicker mb-3">nosso cantinho ♡</p>
              <div className="grid grid-cols-3 gap-3">
                {moreLinks.map((l, i) => (
                  <motion.div key={l.href} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * .03 }}>
                    <Link href={l.href} className="flex min-h-[86px] flex-col items-center justify-center gap-1 rounded-2xl border border-line bg-white p-2 text-center text-[12px] font-bold shadow-[0_3px_0_var(--color-line)] active:translate-y-px">
                      <span className="text-2xl" aria-hidden>{l.emoji}</span>{l.label}
                    </Link>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
