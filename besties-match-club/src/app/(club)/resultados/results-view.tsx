"use client";
import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { fmtPct } from "@/lib/scoring";
import { Avatar } from "@/components/avatar";
import { Heart, Lips, Sparkle } from "@/components/deco";
import { Bar, Provisional } from "@/components/ui";
import { usePrefs } from "@/components/providers";
import { DuoPolaroid } from "./duo";
import { RevealSequence } from "./reveal";
import { ShareCard } from "./share-card";
import { INTEREST_CATS, type MatchVM, type MemberVM } from "./vm";

export function ResultsView({ me, ranking, roundId, roundNumber, intro, question, groupName, slogan, extras }: {
  me: MemberVM; ranking: MatchVM[]; roundId: string; roundNumber: number; intro: string; question: string;
  groupName: string; slogan: string; extras?: ReactNode;
}) {
  const key = `bmc:reveal:${roundId}:${me.id}`;
  const [show, setShow] = useState(false);
  const { sfx } = usePrefs();
  const tops = ranking.filter((m) => m.isTop && m.final != null);

  useEffect(() => {
    try { if (!localStorage.getItem(key)) setShow(true); } catch { /* */ }
  }, [key]);

  function close() {
    try { localStorage.setItem(key, String(Date.now())); } catch { /* */ }
    setShow(false);
  }

  const anyProvisional = ranking.some((m) => !m.definitive);

  return (
    <>
      <AnimatePresence>
        {show && <RevealSequence me={me} friends={ranking.map((r) => r.friend)} tops={tops} intro={intro} question={question} onClose={close} />}
      </AnimatePresence>

      {anyProvisional && (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-lilac bg-white/80 px-4 py-3 text-sm">
          <span className="text-xl" aria-hidden>⏳</span>
          <p><b>Alguns resultados ainda são provisórios.</b> Eles ficam definitivos quando as duas amigas concluem o teste de compatibilidade e os quizzes uma da outra.</p>
        </div>
      )}

      {tops.length ? (
        <div className="space-y-6">
          {tops.map((t, i) => <TopMatch key={t.friend.id} me={me} m={t} tie={tops.length > 1} index={i} />)}
        </div>
      ) : (
        <div className="paper paper-grid px-6 py-10 text-center">
          <p className="text-5xl">💌</p>
          <p className="font-display mt-3 text-2xl text-cherry">Ainda não dá pra formar um match</p>
          <p className="mx-auto mt-2 max-w-md text-ink-soft">Os resultados saíram, mas faltam respostas suas ou das meninas para calcular. Assim que alguém responder, isso se atualiza sozinho.</p>
        </div>
      )}

      <section className="mt-10">
        <p className="kicker">o ranking do jogo</p>
        <h2 className="font-display text-[2rem] leading-none text-ink">{me.display_name}&apos;s Bestie Matches</h2>
        <ol className="mt-5 space-y-3">
          {ranking.map((m, i) => <RankRow key={m.friend.id} m={m} pos={i + 1} />)}
        </ol>
        <p className="mt-4 text-center text-xs text-ink-soft">
          Os resultados são uma brincadeira baseada nas respostas, não uma medida do valor de uma amizade. ♡
        </p>
      </section>

      <section className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-[auto_1fr] lg:items-start">
        <div>
          <p className="kicker">para o grupo e para o story</p>
          <h2 className="font-display mb-4 text-2xl">Leve seu resultado</h2>
          <ShareCard me={me} top={tops[0] ?? null} ranking={ranking} roundNumber={roundNumber} groupName={groupName} slogan={slogan} />
        </div>
        <div className="space-y-6">{extras}</div>
      </section>

      <div className="mt-10 text-center">
        <button className="btn btn-ghost" onClick={() => { sfx("whoosh"); setShow(true); }}>
          <Sparkle size={16} /> rever a revelação
        </button>
      </div>
    </>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-white px-3 py-3 text-center">
      <p className="text-[11px] font-bold uppercase tracking-wide text-ink-soft">{label}</p>
      <p className="font-display mt-1 text-2xl text-cherry">{value}</p>
      {sub && <p className="text-xs font-semibold text-ink-soft">{sub}</p>}
    </div>
  );
}

function TopMatch({ me, m, tie, index }: { me: MemberVM; m: MatchVM; tie: boolean; index: number }) {
  const [allShared, setAllShared] = useState(false);
  const interests = m.affinity.shared.filter((s) => INTEREST_CATS.includes(s.category));
  const interestList = (interests.length ? interests : m.affinity.shared).slice(0, 6);
  const shared = allShared ? m.affinity.shared : m.affinity.shared.slice(0, 5);
  const F = m.friend.display_name;

  return (
    <motion.article className="paper overflow-hidden" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * .1 }}>
      <span className="tape" style={{ ["--tape" as string]: `color-mix(in srgb, ${m.friend.color} 60%, transparent)` }} />
      <div className="paper-grid relative px-5 pb-6 pt-8 text-center" style={{ background: `linear-gradient(180deg, color-mix(in srgb, ${m.friend.color} 16%, #fff), #fff)` }}>
        <p className="kicker">{tie ? "empate no topo!" : "seu maior match"}</p>
        <h2 className="title-pop mt-1 text-[2.6rem]">IT&apos;S A MATCH! ♡</h2>
        <div className="mt-5"><DuoPolaroid a={me} b={m.friend} size={112} /></div>
        <p className="font-display mt-5 text-[1.9rem] leading-none">{me.display_name} + {F}</p>
        <p className="mt-1 font-semibold text-ink-soft"><span className="font-display text-[2.4rem] text-cherry">{fmtPct(m.final)}</span> de compatibilidade</p>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          {m.mutual && <span className="chip">match recíproco 🫶</span>}
          <Provisional show={!m.definitive} />
        </div>
      </div>

      <div className="space-y-6 px-5 pb-6">
        <div className="grid grid-cols-3 gap-2">
          <Stat label="Afinidade" value={fmtPct(m.affinity.percent)} sub={`${m.affinity.compared} perguntas`} />
          <Stat label="Você sobre ela" value={fmtPct(m.vk.percent)} sub={`${m.vk.correct}/${m.vk.graded} acertos`} />
          <Stat label="Ela sobre você" value={fmtPct(m.fk.percent)} sub={`${m.fk.correct}/${m.fk.graded} acertos`} />
        </div>

        {!m.definitive && m.missing.length > 0 && (
          <div className="rounded-2xl bg-lilac/40 px-4 py-3 text-sm">
            <p className="font-bold">Para virar definitivo, falta:</p>
            <ul className="mt-1 list-inside list-disc text-ink-soft">{m.missing.map((x) => <li key={x}>{x}</li>)}</ul>
          </div>
        )}

        {interestList.length > 0 && (
          <div>
            <h3 className="font-display text-lg">Interesses em comum</h3>
            <div className="mt-2 flex flex-wrap gap-2">
              {interestList.map((s) => <span key={s.question_id} className="chip" title={s.prompt}>{s.answer}</span>)}
            </div>
          </div>
        )}

        {m.affinity.categories.length > 0 && (
          <div>
            <h3 className="font-display text-lg">Onde a sintonia é maior</h3>
            <ul className="mt-3 space-y-2.5">
              {m.affinity.categories.slice(0, 5).map((c, i) => (
                <li key={c.category}>
                  <p className="mb-1 flex justify-between text-sm font-semibold"><span>{c.category}</span><span className="text-ink-soft">{fmtPct(c.score)}</span></p>
                  <Bar value={c.score} delay={i * .08} color={`linear-gradient(90deg, ${m.friend.color}, #A991D4)`} label={c.category} />
                </li>
              ))}
            </ul>
          </div>
        )}

        {m.affinity.shared.length > 0 && (
          <div>
            <h3 className="font-display text-lg">Respostas em que vocês coincidiram</h3>
            <ul className="mt-2 divide-y divide-line">
              {shared.map((s) => (
                <li key={s.question_id} className="flex items-start gap-3 py-2.5">
                  <Heart size={18} color={s.rare ? "#D43C60" : m.friend.color} className="mt-0.5 shrink-0" />
                  <span className="text-sm"><span className="text-ink-soft">{s.prompt}</span><br /><b>{s.answer}</b>
                    {s.rare && <span className="chip chip-lilac ml-2">só vocês duas!</span>}</span>
                </li>
              ))}
            </ul>
            {m.affinity.shared.length > 5 && (
              <button className="btn btn-ghost btn-sm mt-1" onClick={() => setAllShared((v) => !v)}>
                {allShared ? "mostrar menos" : `ver todas as ${m.affinity.shared.length}`}
              </button>
            )}
          </div>
        )}

        {m.insights.length > 0 && (
          <div className="paper-lined rounded-2xl border border-line bg-cream px-4 py-3">
            <div className="flex items-center gap-2"><Lips size={26} /><h3 className="font-display text-lg">Curiosidades da dupla</h3></div>
            <ul className="mt-2 space-y-1.5">
              {m.insights.map((t) => <li key={t} className="font-hand text-[1.35rem] leading-snug text-ink">♡ {t}</li>)}
            </ul>
          </div>
        )}
      </div>
    </motion.article>
  );
}

function RankRow({ m, pos }: { m: MatchVM; pos: number }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="paper overflow-hidden">
      <button className="flex w-full items-center gap-3 px-4 py-3.5 text-left" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <span className="font-display w-6 text-center text-xl text-grape">{pos}</span>
        <Avatar m={m.friend} size={46} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate font-bold">{m.friend.display_name} {m.friend.emoji}</span>
            {m.isTop && <span className="chip !px-2 !py-0.5">top ♡</span>}
            {m.mutual && <span aria-label="recíproco">🫶</span>}
          </span>
          <span className="mt-1.5 block"><Bar value={m.final} color={`linear-gradient(90deg, ${m.friend.color}, #EB76AD)`} delay={pos * .08} label={`Compatibilidade com ${m.friend.display_name}`} /></span>
          <span className="mt-1 block text-xs text-ink-soft">
            você acertou {m.vk.correct}/{m.vk.graded} · ela acertou {m.fk.correct}/{m.fk.graded}
          </span>
        </span>
        <span className="text-right">
          <span className="font-display block text-xl text-cherry">{fmtPct(m.final)}</span>
          {!m.definitive && <span className="text-[10px] font-bold uppercase text-grape">provisório</span>}
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="border-t border-line px-4 pb-4 pt-3">
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <p><b className="block text-base">{fmtPct(m.affinity.percent)}</b>afinidade</p>
                <p><b className="block text-base">{fmtPct(m.vk.percent)}</b>você sobre ela</p>
                <p><b className="block text-base">{fmtPct(m.fk.percent)}</b>ela sobre você</p>
              </div>
              {m.affinity.categories.length > 0 ? (
                <ul className="mt-3 space-y-2">
                  {m.affinity.categories.map((c) => (
                    <li key={c.category} className="grid grid-cols-[110px_1fr_44px] items-center gap-2 text-xs font-semibold">
                      <span className="truncate">{c.category}</span>
                      <Bar value={c.score} height={8} color={m.friend.color} label={c.category} />
                      <span className="text-right text-ink-soft">{Math.round(c.score)}%</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="mt-3 text-xs text-ink-soft">Afinidade por categoria aparece quando as duas responderem ao teste de compatibilidade.</p>}
              {!m.definitive && m.missing.length > 0 && <p className="mt-3 text-xs text-ink-soft">Falta: {m.missing.join(" · ")}</p>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}
