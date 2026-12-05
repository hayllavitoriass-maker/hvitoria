"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { PolaroidProfile, type AvatarMember } from "@/components/avatar";
import { Envelope, Heart, Sparkle } from "@/components/deco";
import { errMsg, usePrefs } from "@/components/providers";
import { QuestionStepper } from "@/components/question-stepper";
import type { AnswerValue, PlayQuestion } from "@/components/question-input";
import { Burst } from "@/components/burst";

interface Props {
  friend: AvatarMember & { id: string; slug: string };
  roundOpen: boolean; released: boolean; roundNumber: number | null;
  published: number | null;
  attempt: { id: string; status: "in_progress" | "completed"; version: number } | null;
  questions: PlayQuestion[];
  initialAnswers: Record<string, AnswerValue>;
}

export function QuizPlayer({ friend, roundOpen, released, roundNumber, published, attempt, questions, initialAnswers }: Props) {
  const router = useRouter();
  const sb = supabaseBrowser();
  const { sfx, toast } = usePrefs();
  const [attemptId, setAttemptId] = useState(attempt?.status === "in_progress" ? attempt.id : null);
  const [phase, setPhase] = useState<"intro" | "play" | "sent">(attempt?.status === "in_progress" ? "play" : "intro");
  const [busy, setBusy] = useState(false);

  async function start(restart = false) {
    setBusy(true);
    const { data, error } = await sb.rpc("start_quiz_attempt", { p_target: friend.id, p_restart: restart });
    setBusy(false);
    if (error) { sfx("error"); return toast(errMsg(error), { tone: "error" }); }
    setAttemptId(data as string); sfx("whoosh");
    if (restart) { router.refresh(); }
    setPhase("play");
  }

  if (!roundOpen) return <Center emoji="🎀" title="Nenhuma rodada aberta">Os quizzes voltam quando a Hay abrir uma nova rodada.</Center>;
  if (!published) return <Center emoji="📖" title={`A ${friend.display_name} ainda está montando o quiz`}>Você recebe um aviso assim que ela publicar ♡</Center>;

  if (phase === "sent") {
    return (
      <div className="relative mx-auto max-w-md pt-6 text-center">
        <Burst />
        <motion.div initial={{ scale: .6, rotate: -8, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 180, damping: 14 }}>
          <Envelope size={180} color={friend.color} className="mx-auto" />
        </motion.div>
        <h1 className="title-pop mt-4 text-[2.6rem]">Enviado!</h1>
        <p className="mt-2 text-ink-soft">Suas respostas sobre a {friend.display_name} foram seladas. O placar só aparece na revelação{released ? "" : ", então nada de spoiler"} ♡</p>
        <div className="mt-6 grid gap-3">
          <Link href="/quiz" className="btn btn-primary">Responder outra amiga</Link>
          <Link href="/" className="btn btn-soft">Voltar ao início</Link>
        </div>
      </div>
    );
  }

  if (phase === "intro") {
    const completed = attempt?.status === "completed";
    const newer = completed && published > (attempt?.version ?? 0);
    return (
      <div className="mx-auto max-w-md pt-2 text-center">
        <p className="kicker">who knows {friend.display_name} best?</p>
        <div className="mt-4 flex justify-center"><PolaroidProfile m={friend} tilt={-3} size={170} caption={`quiz da ${friend.display_name}`} /></div>
        {completed ? (
          <>
            <h1 className="font-display mt-6 text-3xl text-cherry">{newer ? "Tem versão nova!" : "Você já respondeu ✓"}</h1>
            <p className="mt-2 text-ink-soft">
              {newer ? `Você respondeu a v${attempt!.version}, mas a ${friend.display_name} publicou a v${published}. Quer jogar de novo? A tentativa nova passa a valer.`
                : `Sua resposta da v${attempt!.version} está guardada para a Rodada ${roundNumber}. Pode refazer se quiser: a última tentativa concluída é a que vale.`}
            </p>
            <div className="mt-6 grid gap-3">
              <button className="btn btn-primary" disabled={busy} onClick={() => start(true)}>{newer ? "Responder a nova versão" : "Refazer o quiz"}</button>
              {released && <Link className="btn btn-soft" href={`/quiz/${friend.slug}?revisar=1`}>Ver gabarito e meus acertos</Link>}
              <Link href="/quiz" className="btn btn-ghost">voltar</Link>
            </div>
          </>
        ) : (
          <>
            <h1 className="font-display mt-6 text-[2.1rem] leading-none text-ink">Quanto você conhece a <span style={{ color: friend.color }}>{friend.display_name}</span>?</h1>
            <p className="mt-3 text-ink-soft">{questions.length} perguntas · ninguém vê suas respostas antes da revelação · dá pra parar e continuar depois.</p>
            <motion.button className="btn btn-primary mt-6 w-full text-base" whileTap={{ scale: .97 }} disabled={busy} onClick={() => start(false)}>
              Abrir o envelope <Heart size={18} color="#fff" />
            </motion.button>
          </>
        )}
      </div>
    );
  }

  return (
    <QuestionStepper
      questions={questions}
      initial={initialAnswers}
      color={friend.color}
      header={
        <div className="mb-4 flex items-center gap-2">
          <Sparkle size={16} color={friend.color} />
          <p className="font-hand text-2xl">quiz sobre a <b style={{ color: friend.color }}>{friend.display_name}</b></p>
          {attempt && attempt.status === "in_progress" && published > attempt.version && (
            <button className="chip ml-auto" onClick={() => start(true)}>nova versão: recomeçar</button>
          )}
        </div>
      }
      onSave={async (q, v) => {
        const { error } = await sb.rpc("save_quiz_answer", { p_attempt: attemptId, p_question: q.id, p_option_ids: v.option_ids, p_scale: v.scale_value, p_text: v.text_value });
        if (error) throw error;
      }}
      onFinish={async () => {
        const { error } = await sb.rpc("complete_quiz_attempt", { p_attempt: attemptId });
        if (error) throw error;
        sfx("success"); setPhase("sent"); router.refresh();
      }}
    />
  );
}

function Center({ emoji, title, children }: { emoji: string; title: string; children: React.ReactNode }) {
  return (
    <AnimatePresence>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="paper mx-auto max-w-md p-8 text-center">
        <p className="text-5xl">{emoji}</p>
        <h1 className="font-display mt-3 text-2xl text-cherry">{title}</h1>
        <p className="mt-2 text-ink-soft">{children}</p>
        <Link href="/quiz" className="btn btn-soft mt-5">voltar</Link>
      </motion.div>
    </AnimatePresence>
  );
}
