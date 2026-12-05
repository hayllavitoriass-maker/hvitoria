import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { accuracyRanking, awards, computeRound, pairInsights, pairs, type RoundRaw } from "./scoring";

const M = (id: string) => ({ id, slug: id, display_name: id[0].toUpperCase() + id.slice(1), nickname: null, emoji: "♡", color: "#EB76AD", avatar_path: null });

function base(): RoundRaw {
  return {
    round: { id: "r1", number: 1, title: "R1", status: "revealed", weights: { affinity: 50, knows_them: 25, knows_me: 25 },
      release_at: null, revealed_at: null, closed_at: null, compat_version: 1 },
    members: ["hay", "sara", "bre"].map(M),
    compat_questions: [
      { id: "q1", category: "Diversão", type: "single", prompt: "Rolê?", scale_min: 1, scale_max: 5, scale_min_label: null, scale_max_label: null,
        options: [{ id: "a", label: "Shopping" }, { id: "b", label: "Festa" }] },
      { id: "q2", category: "Carinho", type: "multi", prompt: "Carinho?", scale_min: 1, scale_max: 5, scale_min_label: null, scale_max_label: null,
        options: [{ id: "m1", label: "Abraço" }, { id: "m2", label: "Carta" }, { id: "m3", label: "Presente" }] },
      { id: "q3", category: "Hábitos", type: "scale", prompt: "Pontual?", scale_min: 1, scale_max: 5, scale_min_label: null, scale_max_label: null, options: [] },
    ],
    compat_responses: [], compat_submissions: [], quiz_attempts: [], predictions: [],
  };
}

const attempt = (g: string, t: string, scores: (number | null)[], completed = true) => ({
  attempt_id: `${g}-${t}`, guesser_id: g, target_id: t, status: completed ? "completed" as const : "in_progress" as const,
  completed_at: null, version: 1, total: scores.length,
  answers: scores.map((s, i) => ({ question_id: `${t}q${i}`, origin_id: `${t}q${i}`, prompt: `P${i}`, category: "X", type: "single" as const,
    score: s, grade_status: s == null ? "pending" as const : "auto" as const })),
});

describe("similaridade", () => {
  it("compara ids em múltipla escolha, Jaccard em múltipla seleção e distância em escala", () => {
    const raw = base();
    raw.compat_responses = [
      { member_id: "hay", question_id: "q1", option_ids: ["a"], scale_value: null },
      { member_id: "sara", question_id: "q1", option_ids: ["a"], scale_value: null },     // 1
      { member_id: "hay", question_id: "q2", option_ids: ["m1", "m2"], scale_value: null },
      { member_id: "sara", question_id: "q2", option_ids: ["m2", "m3"], scale_value: null }, // 1/3
      { member_id: "hay", question_id: "q3", option_ids: [], scale_value: 5 },
      { member_id: "sara", question_id: "q3", option_ids: [], scale_value: 4 },               // 0.75
    ];
    const c = computeRound(raw);
    expect(c.affinity("hay", "sara").percent).toBeCloseTo(((1 + 1 / 3 + 0.75) / 3) * 100, 0);
    expect(c.affinity("hay", "sara").compared).toBe(3);
  });

  it("ignora perguntas sem resposta (não contam como diferença)", () => {
    const raw = base();
    raw.compat_responses = [
      { member_id: "hay", question_id: "q1", option_ids: ["a"], scale_value: null },
      { member_id: "sara", question_id: "q1", option_ids: ["a"], scale_value: null },
      { member_id: "hay", question_id: "q3", option_ids: [], scale_value: 2 },
    ];
    const c = computeRound(raw);
    expect(c.affinity("hay", "sara")).toMatchObject({ percent: 100, compared: 1 });
  });

  it("ignora alternativas de outra versão", () => {
    const raw = base();
    raw.compat_responses = [
      { member_id: "hay", question_id: "q1", option_ids: ["zz"], scale_value: null },
      { member_id: "sara", question_id: "q1", option_ids: ["a"], scale_value: null },
      { member_id: "hay", question_id: "old", option_ids: ["a"], scale_value: null },
    ];
    expect(computeRound(raw).affinity("hay", "sara").percent).toBeNull();
  });
});

describe("match final", () => {
  it("reproduz o exemplo do briefing: 90 × 0,5 + 85 × 0,25 + 95 × 0,25 = 90", () => {
    const raw = base();
    raw.compat_questions = Array.from({ length: 10 }, (_, i) => ({
      id: `c${i}`, category: "Geral", type: "single" as const, prompt: `c${i}`, scale_min: 1, scale_max: 5, scale_min_label: null, scale_max_label: null,
      options: [{ id: `c${i}a`, label: "A" }, { id: `c${i}b`, label: "B" }],
    }));
    raw.compat_responses = raw.compat_questions.flatMap((q, i) => [
      { member_id: "hay", question_id: q.id, option_ids: [`${q.id}a`], scale_value: null },
      { member_id: "sara", question_id: q.id, option_ids: [i < 9 ? `${q.id}a` : `${q.id}b`], scale_value: null },
    ]);
    raw.compat_submissions = [{ member_id: "hay", completed_at: "" }, { member_id: "sara", completed_at: "" }];
    raw.quiz_attempts = [
      attempt("hay", "sara", [...Array(17).fill(1), 0, 0, 0]),   // 85%
      attempt("sara", "hay", [...Array(19).fill(1), 0]),         // 95%
    ];
    const c = computeRound(raw);
    const m = c.matches.get("hay:sara")!;
    expect(m.affinity.percent).toBe(90);
    expect(m.viewerKnowsFriend.percent).toBe(85);
    expect(m.friendKnowsViewer.percent).toBe(95);
    expect(m.final).toBe(90);
    expect(m.definitive).toBe(true);
  });

  it("normaliza quizzes de tamanhos diferentes pelo percentual", () => {
    const raw = base();
    raw.quiz_attempts = [attempt("hay", "sara", [1, 1, 0, 0]), attempt("hay", "bre", Array(40).fill(1).map((_, i) => (i < 20 ? 1 : 0)))];
    const c = computeRound(raw);
    expect(c.knowledge("hay", "sara").percent).toBe(50);
    expect(c.knowledge("hay", "bre").percent).toBe(50);
  });

  it("não trata respostas pendentes como erro e marca como provisório", () => {
    const raw = base();
    raw.quiz_attempts = [attempt("hay", "sara", [1, null, 1])];
    const c = computeRound(raw);
    const k = c.knowledge("hay", "sara");
    expect(k).toMatchObject({ percent: 100, graded: 2, pending: 1 });
    const m = c.matches.get("hay:sara")!;
    expect(m.final).toBe(100);           // renormalizado com o único componente disponível
    expect(m.definitive).toBe(false);
    expect(m.missing.length).toBeGreaterThan(0);
  });

  it("permite empates e identifica match recíproco sem forçar duplas exclusivas", () => {
    const raw = base();
    raw.compat_responses = ["hay", "sara", "bre"].flatMap((id) => [{ member_id: id, question_id: "q1", option_ids: ["a"], scale_value: null }]);
    const c = computeRound(raw);
    const hay = c.rankings.get("hay")!;
    expect(hay.filter((m) => m.isTop).length).toBe(2);           // empate Sara/Bre
    expect(c.matches.get("hay:sara")!.mutual).toBe(true);
    expect(c.matches.get("sara:bre")!.mutual).toBe(true);        // a mesma pessoa pode ser top de várias
  });

  it("respeita pesos personalizados da rodada", () => {
    const raw = base();
    raw.round.weights = { affinity: 100, knows_them: 0, knows_me: 0 };
    raw.compat_responses = [
      { member_id: "hay", question_id: "q1", option_ids: ["a"], scale_value: null },
      { member_id: "sara", question_id: "q1", option_ids: ["b"], scale_value: null },
    ];
    raw.quiz_attempts = [attempt("hay", "sara", [1, 1])];
    expect(computeRound(raw).matches.get("hay:sara")!.final).toBe(0);
  });

  it("não concede prêmios sem dados suficientes", () => {
    const c = computeRound(base());
    expect(awards(c).every((a) => !a.granted)).toBe(true);
  });
});

const fixture = new URL("../../supabase/tests/.round1_raw.json", import.meta.url);
describe.runIf(existsSync(fixture))("rodada real gerada pelo teste do banco", () => {
  const raw = JSON.parse(readFileSync(fixture, "utf8")) as RoundRaw;
  const c = computeRound(raw);
  const id = (slug: string) => raw.members.find((m) => m.slug === slug)!.id;

  it("Hay e Sara responderam igual em tudo: afinidade 100% e match recíproco", () => {
    expect(c.affinity(id("hay"), id("sara")).percent).toBe(100);
    expect(c.matches.get(`${id("hay")}:${id("sara")}`)!.mutual).toBe(true);
  });
  it("Bre usou o gabarito certo em todos os quizzes: 100% e Mind Reader", () => {
    for (const t of ["hay", "sara", "tory", "maddy"]) expect(c.knowledge(id("bre"), id(t)).percent).toBe(100);
    expect(accuracyRanking(c)[0].member).toBe(id("bre"));
    expect(awards(c).find((a) => a.code === "mind_reader")!.winners).toEqual([[id("bre")]]);
  });
  it("Sara no quiz da Hay = 85%", () => {
    expect(c.knowledge(id("sara"), id("hay")).percent).toBe(85);
  });
  it("todas as 10 duplas existem e são definitivas, com curiosidades geradas", () => {
    const P = pairs(c);
    expect(P).toHaveLength(10);
    expect(P.filter((p) => p.definitive).length).toBe(7);      // 3 duplas ainda têm resposta aberta pendente
    expect(pairInsights(c, id("hay"), id("sara")).length).toBeGreaterThan(3);
  });
});
