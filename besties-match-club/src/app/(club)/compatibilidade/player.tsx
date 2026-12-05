"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { motion } from "motion/react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { QuestionStepper } from "@/components/question-stepper";
import type { AnswerValue, PlayQuestion } from "@/components/question-input";
import { errMsg, usePrefs } from "@/components/providers";
import { Burst } from "@/components/burst";
import { HeartOutline, Heart } from "@/components/deco";

export function CompatPlayer({ questions, initial, submitted, canCopy, closed }: {
  questions: PlayQuestion[]; initial: Record<string, AnswerValue>; submitted: boolean; canCopy: boolean; closed: boolean;
}) {
  const router = useRouter();
  const sb = supabaseBrowser();
  const { sfx, toast } = usePrefs();
  const [mode, setMode] = useState<"play" | "done">(submitted ? "done" : "play");
  const [justSent, setJustSent] = useState(false);
  const [key, setKey] = useState(0);

  async function copyPrevious() {
    const { data, error } = await sb.rpc("copy_previous_compat");
    if (error) return toast(errMsg(error), { tone: "error" });
    toast(`${data} respostas reaproveitadas da rodada anterior. Confira e ajuste ♡`, { emoji: "🪄" });
    router.refresh(); setKey((k) => k + 1);
  }

  if (mode === "done") {
    return (
      <div className="relative mx-auto max-w-md text-center">
        {justSent && <Burst />}
        <motion.div initial={{ scale: .8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="paper paper-grid p-7">
          <div className="flex justify-center gap-1"><Heart size={34} /><HeartOutline size={34} /><Heart size={34} color="#D6C2F3" /></div>
          <h2 className="font-display mt-3 text-3xl text-cherry">Alma revelada ✓</h2>
          <p className="mt-2 text-ink-soft">Seu teste está concluído. Você ainda pode mudar respostas até a rodada ser encerrada; as meninas recebem um aviso.</p>
          {!closed && <button className="btn btn-soft mt-5 w-full" onClick={() => { setMode("play"); setJustSent(false); }}>Revisar minhas respostas</button>}
        </motion.div>
      </div>
    );
  }

  return (
    <div key={key}>
      {canCopy && (
        <div className="paper mx-auto mb-5 flex max-w-xl items-center gap-3 p-4">
          <span className="text-2xl" aria-hidden>🪄</span>
          <p className="flex-1 text-sm">Quer começar com as respostas que você deu na rodada anterior?</p>
          <button className="btn btn-soft btn-sm" onClick={copyPrevious}>Reaproveitar</button>
        </div>
      )}
      <QuestionStepper
        questions={questions}
        initial={initial}
        disabled={closed}
        finishLabel={submitted ? "Salvar e voltar" : "Concluir o teste"}
        onSave={async (q, v) => {
          const { error } = await sb.rpc("save_compat_response", { p_question: q.id, p_option_ids: v.option_ids, p_scale: v.scale_value });
          if (error) throw error;
        }}
        onFinish={async () => {
          if (!submitted) { const { error } = await sb.rpc("submit_compat"); if (error) throw error; sfx("success"); setJustSent(true); }
          setMode("done"); router.refresh();
        }}
      />
    </div>
  );
}
