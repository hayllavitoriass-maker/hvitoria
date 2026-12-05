"use client";
import { motion } from "motion/react";
import { mediaUrl, type QuestionType } from "@/lib/types";
import { IconCheck } from "./icons";
import { usePrefs } from "./providers";
import { vibrate } from "@/lib/sound";

export interface PlayQuestion {
  id: string; type: QuestionType; prompt: string; category: string; image_path: string | null;
  scale_min: number; scale_max: number; scale_min_label: string | null; scale_max_label: string | null;
  options: { id: string; label: string; image_path: string | null }[];
}
export interface AnswerValue { option_ids: string[]; scale_value: number | null; text_value: string | null }
export const emptyAnswer: AnswerValue = { option_ids: [], scale_value: null, text_value: null };

export function isAnswered(q: PlayQuestion, v: AnswerValue | undefined) {
  if (!v) return false;
  if (q.type === "scale") return v.scale_value != null;
  if (q.type === "open") return !!v.text_value?.trim();
  return v.option_ids.length > 0;
}

const LETTERS = "ABCDEFGHIJ";

/** Entrada de resposta para todos os formatos. `review` mostra o gabarito (pós-revelação). */
export function QuestionInput({ q, value, onChange, disabled, review }: {
  q: PlayQuestion; value: AnswerValue; onChange: (v: AnswerValue) => void; disabled?: boolean;
  review?: { option_ids: string[]; scale_value: number | null; accepted_texts: string[] } | null;
}) {
  const { sfx } = usePrefs();
  const pick = (v: AnswerValue) => { if (disabled) return; sfx("select"); vibrate(8); onChange(v); };

  if (q.type === "scale") {
    const steps = Array.from({ length: q.scale_max - q.scale_min + 1 }, (_, i) => q.scale_min + i);
    return (
      <div>
        <div role="radiogroup" aria-label={q.prompt} className="flex justify-between gap-2">
          {steps.map((n, i) => {
            const on = value.scale_value === n;
            const correct = review?.scale_value === n;
            return (
              <motion.button key={n} type="button" role="radio" aria-checked={on} disabled={disabled}
                whileTap={{ scale: .9 }} onClick={() => pick({ ...value, scale_value: n })}
                className="relative grid aspect-square flex-1 place-items-center rounded-full border-2 font-display text-xl transition"
                style={{
                  maxWidth: 64,
                  borderColor: on ? "var(--accent)" : correct ? "#1E7B4A" : "var(--color-line)",
                  background: on ? "var(--accent)" : `color-mix(in srgb, var(--color-lilac) ${10 + i * 12}%, #fff)`,
                  color: on ? "#fff" : "var(--color-ink)",
                  boxShadow: correct ? "0 0 0 4px #DFF5E7" : "0 3px 0 var(--color-line)",
                }}>
                {n}
              </motion.button>
            );
          })}
        </div>
        <div className="mt-2 flex justify-between text-xs font-semibold text-ink-soft">
          <span>{q.scale_min_label ?? "Nada a ver"}</span><span>{q.scale_max_label ?? "Total!"}</span>
        </div>
        {review && review.scale_value != null && <p className="mt-2 text-sm font-semibold text-[#1E7B4A]">Resposta certa: {review.scale_value}</p>}
      </div>
    );
  }

  if (q.type === "open") {
    return (
      <div>
        <label className="sr-only" htmlFor={`open-${q.id}`}>Sua resposta</label>
        <input id={`open-${q.id}`} className="field font-hand !text-2xl" maxLength={200} placeholder="escreva aqui…" disabled={disabled}
          value={value.text_value ?? ""} onChange={(e) => onChange({ ...value, text_value: e.target.value })} />
        {review && review.accepted_texts.length > 0 && (
          <p className="mt-2 text-sm font-semibold text-[#1E7B4A]">Respostas aceitas: {review.accepted_texts.join(" · ")}</p>
        )}
      </div>
    );
  }

  const multi = q.type === "multi";
  const isImg = q.type === "image_choice";
  return (
    <div role={multi ? "group" : "radiogroup"} aria-label={q.prompt} className={isImg ? "grid grid-cols-2 gap-3" : "space-y-2.5"}>
      {multi && <p className="text-xs font-bold uppercase tracking-wider text-ink-soft">pode escolher mais de uma</p>}
      {q.options.map((o, i) => {
        const on = value.option_ids.includes(o.id);
        const correct = review?.option_ids.includes(o.id);
        const next = multi
          ? { ...value, option_ids: on ? value.option_ids.filter((x) => x !== o.id) : [...value.option_ids, o.id] }
          : { ...value, option_ids: [o.id] };
        const img = mediaUrl(o.image_path);
        return (
          <motion.button key={o.id} type="button" role={multi ? "checkbox" : "radio"} aria-checked={on} disabled={disabled}
            whileTap={{ scale: .98 }} onClick={() => pick(next)}
            className={`choice ${isImg ? "flex-col !items-stretch !p-2" : ""}`}
            style={correct ? { borderColor: "#1E7B4A", boxShadow: "0 3px 0 #A6DDBB" } : undefined}>
            {isImg ? (
              <>
                <span className="relative block aspect-square overflow-hidden rounded-xl bg-blush/40">
                  {img ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={img} alt={o.label || `Imagem ${LETTERS[i]}`} className="h-full w-full object-cover" loading="lazy" />
                  ) : <span className="grid h-full place-items-center text-3xl">🖼️</span>}
                  {on && <span className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-[var(--accent)] text-white"><IconCheck width={18} height={18} /></span>}
                </span>
                {o.label && <span className="px-1 pt-1 text-center text-sm font-semibold">{o.label}</span>}
              </>
            ) : (
              <>
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 text-sm font-black transition ${on ? "border-transparent bg-[var(--accent)] text-white" : "border-line text-ink-soft"}`}
                  style={{ borderRadius: multi ? 10 : 999 }}>
                  {on ? <IconCheck width={18} height={18} /> : LETTERS[i]}
                </span>
                <span className="flex-1 text-[15px] font-semibold leading-snug">{o.label}</span>
                {correct && <span className="chip chip-ok">certa</span>}
              </>
            )}
          </motion.button>
        );
      })}
    </div>
  );
}
