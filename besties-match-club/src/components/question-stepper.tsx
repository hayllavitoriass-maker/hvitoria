"use client";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { mediaUrl } from "@/lib/types";
import { QuestionInput, emptyAnswer, isAnswered, type AnswerValue, type PlayQuestion } from "./question-input";
import { IconArrow, IconBack } from "./icons";
import { errMsg, usePrefs } from "./providers";
import { Heart } from "./deco";

/** Uma pergunta por tela, com transição de página de diário, salvamento automático e retomada. */
export function QuestionStepper({ questions, initial, color = "var(--accent)", onSave, onFinish, finishLabel = "Enviar respostas", header, disabled }: {
  questions: PlayQuestion[];
  initial: Record<string, AnswerValue>;
  color?: string;
  onSave: (q: PlayQuestion, v: AnswerValue) => Promise<void>;
  onFinish: () => Promise<void>;
  finishLabel?: string;
  header?: ReactNode;
  disabled?: boolean;
}) {
  const { sfx, toast } = usePrefs();
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>(initial);
  const firstOpen = useMemo(() => {
    const i = questions.findIndex((q) => !isAnswered(q, initial[q.id]));
    return i === -1 ? questions.length : i;
  }, [questions, initial]);
  const [idx, setIdx] = useState(firstOpen);
  const [dir, setDir] = useState(1);
  const [saving, setSaving] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const savedRef = useRef<Record<string, string>>(Object.fromEntries(Object.entries(initial).map(([k, v]) => [k, JSON.stringify(v)])));

  const q = questions[idx];
  const answered = questions.filter((x) => isAnswered(x, answers[x.id])).length;
  const done = idx >= questions.length;

  async function persist(qq: PlayQuestion, v: AnswerValue) {
    if (!isAnswered(qq, v)) return true;
    const sig = JSON.stringify(v);
    if (savedRef.current[qq.id] === sig) return true;
    setSaving(true);
    try { await onSave(qq, v); savedRef.current[qq.id] = sig; return true; }
    catch (e) { toast(errMsg(e), { tone: "error" }); sfx("error"); return false; }
    finally { setSaving(false); }
  }

  function change(v: AnswerValue) {
    setAnswers((a) => ({ ...a, [q.id]: v }));
    if (q.type === "single" || q.type === "true_false" || q.type === "image_choice" || q.type === "scale") {
      void persist(q, v).then((ok) => { if (ok) setTimeout(() => go(1, true), 380); });
    }
  }

  async function go(d: 1 | -1, already = false) {
    if (d === 1 && q && !already) {
      const v = answers[q.id];
      if (isAnswered(q, v) && !(await persist(q, v))) return;
    }
    setDir(d); sfx("whoosh");
    setIdx((i) => Math.max(0, Math.min(questions.length, i + d)));
  }

  useEffect(() => { window.scrollTo({ top: 0, behavior: "smooth" }); }, [idx]);

  async function finish() {
    setFinishing(true);
    try { await onFinish(); } catch (e) { toast(errMsg(e), { tone: "error" }); sfx("error"); }
    finally { setFinishing(false); }
  }

  const missing = questions.map((x, i) => ({ x, i })).filter(({ x }) => !isAnswered(x, answers[x.id]));

  return (
    <div className="mx-auto max-w-xl">
      {header}
      <div className="mb-4 flex items-center gap-3">
        <span className="font-display text-lg tabular-nums" style={{ color }}>{Math.min(idx + 1, questions.length)}/{questions.length}</span>
        <div className="progress-track flex-1" role="progressbar" aria-valuenow={answered} aria-valuemax={questions.length} aria-label="Respostas salvas">
          <motion.div className="progress-fill" animate={{ width: `${(answered / Math.max(1, questions.length)) * 100}%` }} transition={{ type: "spring", stiffness: 120, damping: 20 }} />
        </div>
        <span className="w-16 text-right text-xs font-semibold text-ink-soft" aria-live="polite">{saving ? "salvando…" : "salvo ✓"}</span>
      </div>

      <div className="relative" style={{ perspective: 1200 }}>
        <AnimatePresence mode="wait" custom={dir} initial={false}>
          {!done && q ? (
            <motion.div key={q.id} custom={dir}
              initial={{ opacity: 0, rotateY: dir * 24, x: dir * 40 }} animate={{ opacity: 1, rotateY: 0, x: 0 }} exit={{ opacity: 0, rotateY: dir * -24, x: dir * -40 }}
              transition={{ duration: .35, ease: [.22, 1, .36, 1] }} style={{ transformOrigin: dir > 0 ? "left center" : "right center" }}
              className="paper paper-lined p-5 sm:p-7">
              <span className="tape" style={{ ["--tape" as string]: `color-mix(in srgb, ${color} 50%, transparent)` }} />
              <p className="kicker">{q.category}</p>
              <h2 className="font-display mt-1 text-[1.75rem] leading-[1.08] text-ink sm:text-[2rem]">{q.prompt}</h2>
              {q.image_path && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={mediaUrl(q.image_path)!} alt="" className="polaroid mx-auto mt-4 max-h-64 rotate-[-2deg] object-cover !pb-3" />
              )}
              <div className="mt-5">
                <QuestionInput q={q} value={answers[q.id] ?? emptyAnswer} onChange={change} disabled={disabled} />
              </div>
            </motion.div>
          ) : (
            <motion.div key="end" initial={{ opacity: 0, scale: .96 }} animate={{ opacity: 1, scale: 1 }} className="paper p-6 text-center">
              <Heart size={48} className="mx-auto" color={color} />
              <h2 className="font-display mt-3 text-3xl text-cherry">{missing.length ? "Quase lá!" : "Tudo respondido!"}</h2>
              {missing.length ? (
                <>
                  <p className="mt-2 text-ink-soft">Faltam {missing.length} pergunta(s). Suas respostas ficam salvas: pode voltar depois.</p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    {missing.slice(0, 12).map(({ i }) => (
                      <button key={i} className="chip !py-2" onClick={() => { setDir(-1); setIdx(i); }}>pergunta {i + 1}</button>
                    ))}
                  </div>
                </>
              ) : (
                <button className="btn btn-primary mt-5 w-full text-base" onClick={finish} disabled={finishing || disabled}>{finishing ? "Selando o envelope…" : finishLabel}</button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <button className="btn btn-ghost" onClick={() => go(-1)} disabled={idx === 0}><IconBack width={18} height={18} /> anterior</button>
        {!done && (
          <button className="btn btn-soft" onClick={() => go(1)}>
            {q && isAnswered(q, answers[q.id]) ? "próxima" : "pular"} <IconArrow width={18} height={18} />
          </button>
        )}
      </div>
    </div>
  );
}
