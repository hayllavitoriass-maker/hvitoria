import Link from "next/link";
import { getClub, getProgress } from "@/lib/club";
import { notificationText, timeAgo } from "@/lib/catalog";
import { isReleased, type NotificationRow } from "@/lib/types";
import { Avatar, PolaroidProfile } from "@/components/avatar";
import { Bracelet, Heart, Lips, ScatterDeco, Sparkle, Star } from "@/components/deco";
import { DiaryIntro } from "@/components/diary-intro";
import { Bar, Card, Countdown } from "@/components/ui";
import { IconArrow, IconCheck } from "@/components/icons";

export const metadata = { title: "Início" };

const TILTS = [-4, 3, -2, 4, -3];

export default async function Home() {
  const { me, members, friends, group, active, supabase, rounds } = await getClub();
  const progress = active ? await getProgress(active.id) : null;
  const { data: notes } = await supabase.from("notifications").select("id, actor_id, type, payload, created_at, read_at")
    .order("created_at", { ascending: false }).limit(4);

  const texts = group.settings.texts ?? {};
  const features = group.settings.features ?? {};
  const byId = new Map(members.map((m) => [m.id, m]));
  const myP = progress?.members.find((x) => x.member_id === me.id);
  const pairs = progress?.pairs ?? [];
  const released = isReleased(active);
  const lastReleased = rounds.find((r) => isReleased(r));

  const publishedFriends = friends.filter((f) => progress?.members.find((x) => x.member_id === f.id)?.quiz_version);
  const doneFriends = publishedFriends.filter((f) => pairs.some((p) => p.guesser_id === me.id && p.target_id === f.id && p.status === "completed"));

  const checklist = active ? [
    { done: !!myP?.quiz_version, label: myP?.quiz_version ? `Seu quiz está no ar (v${myP.quiz_version})` : "Monte e publique seu quiz secreto", href: "/meu-quiz" },
    { done: publishedFriends.length > 0 && doneFriends.length === friends.length, label: `Quiz das meninas · ${doneFriends.length}/${friends.length}`, href: "/quiz",
      sub: publishedFriends.length < friends.length ? `${friends.length - publishedFriends.length} ainda não publicaram` : undefined },
    { done: !!myP?.compat_submitted, label: myP?.compat_submitted ? "Teste de compatibilidade concluído" : `Teste de compatibilidade · ${myP?.compat_answered ?? 0}/${progress?.compat_total ?? 0}`, href: "/compatibilidade" },
    ...(features.predictions !== false ? [{ done: !!myP?.predicted, label: myP?.predicted ? "Previsão registrada" : "Aposte no seu maior match", href: "/previsoes" }] : []),
  ] : [];

  // movimento em torno do MEU quiz
  const myVersion = myP?.quiz_version ?? null;
  const movement = friends.map((f) => {
    const p = pairs.find((x) => x.guesser_id === f.id && x.target_id === me.id);
    const fresh = p && Date.now() - new Date(p.last_activity_at).getTime() < 10 * 60 * 1000;
    let text: string; let tone: "ok" | "doing" | "idle" = "idle";
    if (!myVersion) { text = `${f.display_name} vai responder quando você publicar`; }
    else if (!p) { text = `${f.display_name} ainda não começou`; }
    else if (p.status === "completed") {
      text = p.version < myVersion ? `${f.display_name} respondeu a v${p.version}. Seu quiz possui uma nova versão!` : `${f.display_name} respondeu ao seu quiz`;
      tone = "ok";
    } else { text = fresh ? `${f.display_name} está respondendo agora…` : `${f.display_name} começou (${p.answered}/${p.total})`; tone = "doing"; }
    return { f, text, tone };
  });

  return (
    <div className="relative">
      <DiaryIntro opening={texts.opening ?? "Five girls. One friendship. Endless stories."} />
      <ScatterDeco className="-z-0" />

      <section className="relative pt-2 text-center">
        <p className="kicker">oi, {me.nickname || me.display_name} {me.emoji}</p>
        <h1 className="title-pop mx-auto mt-1 max-w-xl text-[3.4rem] sm:text-[4.6rem]">{group.name}</h1>
        <p className="font-serif mt-2 text-xl italic text-ink-soft sm:text-2xl">{group.slogan}</p>
        <p className="mx-auto mt-4 max-w-md text-[15px] leading-relaxed text-ink">
          {texts.welcome ?? "Bem-vindas ao nosso cantinho secreto! Aqui vamos descobrir quem realmente conhece quem."}
        </p>
        <Bracelet word={members.map((m) => m.display_name[0]).join("")} className="mt-4 justify-center" />
      </section>

      {/* as cinco */}
      <section aria-label="As cinco integrantes" className="relative -mx-4 mt-8 overflow-x-auto px-4 pb-6 pt-4 scrollbar-none">
        <div className="mx-auto flex w-max gap-5 sm:w-auto sm:flex-wrap sm:justify-center">
          {members.map((m, i) => (
            <div key={m.id} className="animate-float" style={{ animationDelay: `${i * .7}s`, ["--r" as string]: `${TILTS[i % 5]}deg` }}>
              <PolaroidProfile m={m} href={m.id === me.id ? "/perfil" : `/amiga/${m.slug}`} tilt={TILTS[i % 5]} size={128}
                caption={m.id === me.id ? `${m.display_name} (você)` : m.display_name} />
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
        {/* rodada */}
        {active ? (
          <Card tape className="paper-grid">
            <div className="flex flex-wrap items-center gap-2">
              <span className="chip">Rodada {active.number}</span>
              <span className={`chip ${released ? "chip-ok" : "chip-lilac"}`}>{released ? "resultados liberados" : "em andamento"}</span>
            </div>
            <h2 className="font-display mt-3 text-[1.7rem] leading-tight text-ink">{active.title}</h2>

            {released ? (
              <Link href="/resultados" className="btn btn-cherry mt-4 w-full text-base">The results are in… ver meu match <Heart size={18} color="#fff" /></Link>
            ) : active.release_at ? (
              <div className="mt-4">
                <p className="mb-2 text-sm font-semibold text-ink-soft">A revelação acontece em</p>
                <Countdown to={active.release_at} />
              </div>
            ) : (
              <p className="mt-2 text-sm text-ink-soft">A Hay libera os resultados quando todo mundo estiver pronta. Capricha nas respostas ♡</p>
            )}

            <ul className="mt-5 space-y-2.5">
              {checklist.map((c) => (
                <li key={c.href}>
                  <Link href={c.href} className="group flex items-center gap-3 rounded-2xl border border-line bg-white px-3 py-3 transition hover:border-bubblegum">
                    <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 ${c.done ? "border-transparent bg-bubblegum text-white" : "border-line text-transparent"}`}>
                      <IconCheck width={18} height={18} />
                    </span>
                    <span className="flex-1">
                      <span className={`block text-[15px] font-semibold ${c.done ? "text-ink-soft line-through decoration-bubblegum/60" : ""}`}>{c.label}</span>
                      {c.sub && <span className="block text-xs text-ink-soft">{c.sub}</span>}
                    </span>
                    <IconArrow width={18} height={18} className="text-ink-soft transition group-hover:translate-x-0.5" />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        ) : (
          <Card tape>
            <p className="kicker">intervalo entre temporadas</p>
            <h2 className="font-display mt-2 text-2xl">Nenhuma rodada aberta agora</h2>
            <p className="mt-2 text-ink-soft">Quando a Hay abrir uma nova rodada, você recebe um aviso aqui.</p>
            {lastReleased && <Link href="/resultados" className="btn btn-soft mt-4">Rever resultados da Rodada {lastReleased.number}</Link>}
          </Card>
        )}

        <div className="space-y-5">
          <Card tape="rgba(249,212,229,.85)" tilt={.6}>
            <div className="flex items-center gap-2">
              <Lips size={30} />
              <h2 className="font-display text-xl">Quem está de olho no seu quiz</h2>
            </div>
            <ul className="mt-4 space-y-3">
              {movement.map(({ f, text, tone }) => (
                <li key={f.id} className="flex items-center gap-3">
                  <Avatar m={f} size={36} />
                  <span className="flex-1 text-[14px] font-medium">{text}</span>
                  <span aria-hidden>{tone === "ok" ? "💌" : tone === "doing" ? "✍️" : "⏳"}</span>
                </li>
              ))}
            </ul>
            {active && progress && (
              <div className="mt-4">
                <p className="mb-1.5 flex justify-between text-xs font-bold text-ink-soft">
                  <span>Progresso do grupo</span>
                  <span>{groupPercent(progress, members.length)}%</span>
                </p>
                <Bar value={groupPercent(progress, members.length)} label="Progresso do grupo" />
              </div>
            )}
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl">Atividades</h2>
              <Link href="/notificacoes" className="text-sm font-semibold text-ink-soft underline-offset-4 hover:underline">ver todas</Link>
            </div>
            <ul className="mt-3 space-y-3">
              {(notes as NotificationRow[] | null)?.length ? (notes as NotificationRow[]).map((n) => {
                const t = notificationText(n.type, n.actor_id ? byId.get(n.actor_id) : undefined, n.payload);
                return (
                  <li key={n.id}>
                    <Link href={t.href} className="flex items-start gap-3">
                      <span className="text-xl" aria-hidden>{t.emoji}</span>
                      <span className="flex-1 text-sm"><span className={n.read_at ? "" : "font-bold"}>{t.text}</span>
                        <span className="block text-xs text-ink-soft">{timeAgo(n.created_at)}</span></span>
                    </Link>
                  </li>
                );
              }) : <li className="text-sm text-ink-soft">Nada por aqui ainda. Que tal começar pelo seu quiz?</li>}
            </ul>
          </Card>
        </div>
      </div>

      <div className="mt-10 flex items-center justify-center gap-3 text-ink-soft" aria-hidden>
        <Star size={16} /><Sparkle size={14} /><span className="font-hand text-xl">feito com amor, só pra nós cinco</span><Sparkle size={14} /><Star size={16} />
      </div>
    </div>
  );
}

function groupPercent(p: NonNullable<Awaited<ReturnType<typeof getProgress>>>, n: number) {
  const totalPairs = n * (n - 1);
  const done = p.pairs.filter((x) => x.status === "completed").length;
  const compat = p.members.filter((m) => m.compat_submitted).length;
  return Math.round(((done / Math.max(1, totalPairs)) * 0.6 + (compat / Math.max(1, n)) * 0.4) * 100);
}
