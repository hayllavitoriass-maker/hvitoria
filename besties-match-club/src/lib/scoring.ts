/**
 * Besties Match Club ♡ · Algoritmo de compatibilidade
 *
 * Tudo aqui é determinístico e calculado a partir dos dados reais da rodada
 * (que só chegam do banco após a liberação). Nada é aleatório.
 *
 *   Match(A→B) = Afinidade × wAfinidade + (A conhece B) × wConhece + (B conhece A) × wConhecida
 *
 * • Afinidade: média da similaridade nas perguntas compartilhadas respondidas pelas duas.
 *     múltipla escolha / V ou F / imagem → 1 se mesma alternativa (por id), senão 0
 *     escala → 1 − |a − b| / (máx − mín)
 *     múltipla seleção → |A ∩ B| / |A ∪ B|  (proporção de alternativas compartilhadas)
 * • Conhecimento: média das notas (0–1) que o backend deu às respostas da amiga no quiz da outra.
 *   Perguntas sem resposta ou aguardando correção manual não contam como erro (ficam fora da média).
 * • Tudo é normalizado para 0–100. Se faltar algum componente, os pesos disponíveis são
 *   renormalizados e o resultado é marcado como PROVISÓRIO.
 * • DEFINITIVO só quando: as duas concluíram a compatibilidade, cada uma concluiu o quiz da outra
 *   e não há respostas abertas aguardando correção.
 */

export type QuestionType = "single" | "true_false" | "image_choice" | "open" | "scale" | "multi";

export interface RawMember {
  id: string; slug: string; display_name: string; nickname: string | null;
  emoji: string; color: string; avatar_path: string | null;
}
export interface RawCompatQuestion {
  id: string; category: string; type: QuestionType; prompt: string;
  scale_min: number; scale_max: number; scale_min_label: string | null; scale_max_label: string | null;
  options: { id: string; label: string }[];
}
export interface RawCompatResponse { member_id: string; question_id: string; option_ids: string[]; scale_value: number | null }
export interface RawQuizAnswer {
  question_id: string; origin_id: string; prompt: string; category: string; type: QuestionType;
  score: number | null; grade_status: "auto" | "pending" | "manual";
}
export interface RawAttempt {
  attempt_id: string; guesser_id: string; target_id: string; status: "in_progress" | "completed";
  completed_at: string | null; version: number; total: number; answers: RawQuizAnswer[];
}
export interface RawPrediction { member_id: string; predicted_member_id: string; estimates: Record<string, number>; note: string | null }
export interface Weights { affinity: number; knows_them: number; knows_me: number }
export interface RoundRaw {
  round: { id: string; number: number; title: string; status: "open" | "revealed" | "closed"; weights: Weights;
           release_at: string | null; revealed_at: string | null; closed_at: string | null; compat_version: number };
  members: RawMember[];
  compat_questions: RawCompatQuestion[];
  compat_responses: RawCompatResponse[];
  compat_submissions: { member_id: string; completed_at: string }[];
  quiz_attempts: RawAttempt[];
  predictions: RawPrediction[];
}

export interface Knowledge {
  percent: number | null;    // 0–100, média das notas válidas
  correct: number;           // acertos completos (nota 1)
  graded: number;            // respostas válidas consideradas
  answered: number;
  total: number;             // perguntas ativas na versão respondida
  pending: number;           // aguardando correção manual
  completed: boolean;
  version: number | null;
}
export interface SharedAnswer { question_id: string; prompt: string; category: string; answer: string; rare: boolean }
export interface CategoryScore { category: string; score: number; count: number }
export interface Affinity { percent: number | null; compared: number; categories: CategoryScore[]; shared: SharedAnswer[] }

export interface Match {
  viewer: string; friend: string;
  final: number | null;
  affinity: Affinity;
  viewerKnowsFriend: Knowledge;
  friendKnowsViewer: Knowledge;
  definitive: boolean;
  missing: string[];          // o que falta para virar definitivo
  isTop: boolean;
  mutual: boolean;
}

export const DEFAULT_WEIGHTS: Weights = { affinity: 50, knows_them: 25, knows_me: 25 };
const EPS = 0.05;

export const round1 = (n: number) => Math.round(n * 10) / 10;

function similarity(q: RawCompatQuestion, a: RawCompatResponse, b: RawCompatResponse): number | null {
  const valid = new Set(q.options.map((o) => o.id));
  if (q.type === "scale") {
    if (a.scale_value == null || b.scale_value == null) return null;
    const span = q.scale_max - q.scale_min;
    if (span <= 0) return null;
    return Math.max(0, 1 - Math.abs(a.scale_value - b.scale_value) / span);
  }
  const A = new Set(a.option_ids.filter((id) => valid.has(id)));
  const B = new Set(b.option_ids.filter((id) => valid.has(id)));
  if (A.size === 0 || B.size === 0) return null;            // resposta inválida/ausente não conta
  if (q.type === "multi") {
    let inter = 0;
    A.forEach((id) => { if (B.has(id)) inter++; });
    const union = new Set([...A, ...B]).size;
    return inter / union;
  }
  if (q.type === "open") return null;                         // aberta não entra na compatibilidade
  const [x] = [...A]; const [y] = [...B];
  return x === y ? 1 : 0;
}

export interface Computed {
  raw: RoundRaw;
  weights: Weights;
  members: RawMember[];
  memberById: Map<string, RawMember>;
  matches: Map<string, Match>;               // chave `${viewer}:${friend}`
  rankings: Map<string, Match[]>;            // por integrante, ordenado
  compatDone: Set<string>;
  knowledge: (guesser: string, target: string) => Knowledge;
  affinity: (a: string, b: string) => Affinity;
}

export function computeRound(raw: RoundRaw): Computed {
  const weights = normalizeWeights(raw.round.weights);
  const members = raw.members;
  const memberById = new Map(members.map((m) => [m.id, m]));
  const compatDone = new Set(raw.compat_submissions.map((s) => s.member_id));
  const qById = new Map(raw.compat_questions.map((q) => [q.id, q]));

  const respByMember = new Map<string, Map<string, RawCompatResponse>>();
  for (const r of raw.compat_responses) {
    if (!qById.has(r.question_id)) continue;                    // só perguntas desta versão
    if (!respByMember.has(r.member_id)) respByMember.set(r.member_id, new Map());
    respByMember.get(r.member_id)!.set(r.question_id, r);
  }

  // quantas integrantes escolheram cada alternativa (para detectar "só vocês duas")
  const optionPickers = new Map<string, Set<string>>();
  for (const r of raw.compat_responses) for (const id of r.option_ids) {
    if (!optionPickers.has(id)) optionPickers.set(id, new Set());
    optionPickers.get(id)!.add(r.member_id);
  }

  const affCache = new Map<string, Affinity>();
  function affinity(a: string, b: string): Affinity {
    const key = [a, b].sort().join(":");
    if (affCache.has(key)) return affCache.get(key)!;
    const ra = respByMember.get(a); const rb = respByMember.get(b);
    const cats = new Map<string, { sum: number; count: number }>();
    const shared: SharedAnswer[] = [];
    let sum = 0, count = 0;
    if (ra && rb) {
      for (const q of raw.compat_questions) {
        const x = ra.get(q.id), y = rb.get(q.id);
        if (!x || !y) continue;
        const s = similarity(q, x, y);
        if (s == null) continue;
        sum += s; count++;
        const c = cats.get(q.category) ?? { sum: 0, count: 0 };
        c.sum += s; c.count++; cats.set(q.category, c);
        if (s === 1) {
          let answer: string;
          if (q.type === "scale") answer = `${x.scale_value} de ${q.scale_max}`;
          else answer = q.options.filter((o) => x.option_ids.includes(o.id)).map((o) => o.label).join(", ");
          const rare = q.type !== "scale" && x.option_ids.every((id) => {
            const pickers = optionPickers.get(id); return !!pickers && pickers.size === 2;
          }) && members.length > 2;
          shared.push({ question_id: q.id, prompt: q.prompt, category: q.category, answer, rare });
        }
      }
    }
    const res: Affinity = {
      percent: count ? round1((sum / count) * 100) : null,
      compared: count,
      categories: [...cats.entries()].map(([category, v]) => ({ category, score: round1((v.sum / v.count) * 100), count: v.count }))
        .sort((p, q) => q.score - p.score || q.count - p.count),
      shared,
    };
    affCache.set(key, res);
    return res;
  }

  const attemptByPair = new Map(raw.quiz_attempts.map((a) => [`${a.guesser_id}:${a.target_id}`, a]));
  function knowledge(guesser: string, target: string): Knowledge {
    const att = attemptByPair.get(`${guesser}:${target}`);
    if (!att) return { percent: null, correct: 0, graded: 0, answered: 0, total: 0, pending: 0, completed: false, version: null };
    const graded = att.answers.filter((x) => x.score != null);
    const sum = graded.reduce((acc, x) => acc + Number(x.score), 0);
    return {
      percent: graded.length ? round1((sum / graded.length) * 100) : null,
      correct: graded.filter((x) => Number(x.score) >= 0.9999).length,
      graded: graded.length,
      answered: att.answers.length,
      total: att.total,
      pending: att.answers.filter((x) => x.score == null).length,
      completed: att.status === "completed",
      version: att.version,
    };
  }

  const matches = new Map<string, Match>();
  for (const v of members) for (const f of members) {
    if (v.id === f.id) continue;
    const aff = affinity(v.id, f.id);
    const vk = knowledge(v.id, f.id);
    const fk = knowledge(f.id, v.id);
    const parts: [number | null, number][] = [
      [aff.percent, weights.affinity], [vk.percent, weights.knows_them], [fk.percent, weights.knows_me],
    ];
    const avail = parts.filter(([val, w]) => val != null && w > 0);
    const wsum = avail.reduce((s, [, w]) => s + w, 0);
    const final = wsum > 0 ? round1(avail.reduce((s, [val, w]) => s + (val as number) * w, 0) / wsum) : null;

    const missing: string[] = [];
    if (!compatDone.has(v.id)) missing.push(`${v.display_name} concluir a compatibilidade`);
    if (!compatDone.has(f.id)) missing.push(`${f.display_name} concluir a compatibilidade`);
    if (!vk.completed) missing.push(`${v.display_name} concluir o quiz da ${f.display_name}`);
    if (!fk.completed) missing.push(`${f.display_name} concluir o quiz da ${v.display_name}`);
    if (vk.pending) missing.push(`${f.display_name} corrigir ${vk.pending} resposta(s) aberta(s)`);
    if (fk.pending) missing.push(`${v.display_name} corrigir ${fk.pending} resposta(s) aberta(s)`);

    matches.set(`${v.id}:${f.id}`, {
      viewer: v.id, friend: f.id, final, affinity: aff, viewerKnowsFriend: vk, friendKnowsViewer: fk,
      definitive: missing.length === 0 && final != null, missing, isTop: false, mutual: false,
    });
  }

  // rankings + topo (empates permitidos) + reciprocidade
  const rankings = new Map<string, Match[]>();
  for (const v of members) {
    const list = members.filter((f) => f.id !== v.id).map((f) => matches.get(`${v.id}:${f.id}`)!)
      .sort((a, b) => (b.final ?? -1) - (a.final ?? -1)
        || (b.affinity.percent ?? -1) - (a.affinity.percent ?? -1)
        || memberById.get(a.friend)!.display_name.localeCompare(memberById.get(b.friend)!.display_name));
    const best = list[0]?.final;
    if (best != null) for (const m of list) if (m.final != null && Math.abs(m.final - best) < EPS) m.isTop = true;
    rankings.set(v.id, list);
  }
  for (const m of matches.values()) {
    const back = matches.get(`${m.friend}:${m.viewer}`);
    m.mutual = m.isTop && !!back?.isTop;
  }

  return { raw, weights, members, memberById, matches, rankings, compatDone, knowledge, affinity };
}

export function normalizeWeights(w: Partial<Weights> | null | undefined): Weights {
  const x = { ...DEFAULT_WEIGHTS, ...(w ?? {}) };
  const total = x.affinity + x.knows_them + x.knows_me;
  if (!(total > 0)) return DEFAULT_WEIGHTS;
  return { affinity: (x.affinity / total) * 100, knows_them: (x.knows_them / total) * 100, knows_me: (x.knows_me / total) * 100 };
}

/* ───────────────────────── Pares, prêmios e estatísticas ───────────────────────── */

export interface Pair {
  a: string; b: string;
  final: number | null;          // média das duas direções (iguais quando os pesos de conhecimento são iguais)
  affinity: number | null;
  mutualKnowledge: number | null; // média de A conhece B e B conhece A
  definitive: boolean;
  mutual: boolean;
}

export function pairs(c: Computed): Pair[] {
  const out: Pair[] = [];
  const ms = c.members;
  for (let i = 0; i < ms.length; i++) for (let j = i + 1; j < ms.length; j++) {
    const ab = c.matches.get(`${ms[i].id}:${ms[j].id}`)!;
    const ba = c.matches.get(`${ms[j].id}:${ms[i].id}`)!;
    const finals = [ab.final, ba.final].filter((x): x is number => x != null);
    const ks = [ab.viewerKnowsFriend.percent, ab.friendKnowsViewer.percent];
    out.push({
      a: ms[i].id, b: ms[j].id,
      final: finals.length ? round1(finals.reduce((s, x) => s + x, 0) / finals.length) : null,
      affinity: ab.affinity.percent,
      mutualKnowledge: ks.every((x) => x != null) ? round1(((ks[0] as number) + (ks[1] as number)) / 2) : null,
      definitive: ab.definitive && ba.definitive,
      mutual: ab.mutual,
    });
  }
  return out.sort((p, q) => (q.final ?? -1) - (p.final ?? -1));
}

export interface Award {
  code: string; title: string; subtitle: string; emoji: string;
  winners: string[][];            // cada item: ids (1 pessoa ou dupla); empates geram vários
  value: string | null;
  granted: boolean;
  reason?: string;                 // por que ainda não foi concedido
}

function topBy<T>(items: T[], score: (t: T) => number | null): T[] {
  const scored = items.map((t) => [t, score(t)] as const).filter(([, s]) => s != null) as [T, number][];
  if (!scored.length) return [];
  const best = Math.max(...scored.map(([, s]) => s));
  return scored.filter(([, s]) => Math.abs(s - best) < EPS).map(([t]) => t);
}

export interface MemberAccuracy {
  member: string; percent: number | null; correct: number; graded: number; quizzesDone: number; others: number;
}

export function accuracyRanking(c: Computed): MemberAccuracy[] {
  return c.members.map((m) => {
    const ks = c.members.filter((f) => f.id !== m.id).map((f) => c.knowledge(m.id, f.id));
    const done = ks.filter((k) => k.completed && k.pending === 0 && k.percent != null);
    const pct = done.length ? round1(done.reduce((s, k) => s + (k.percent as number), 0) / done.length) : null;
    return {
      member: m.id, percent: pct,
      correct: done.reduce((s, k) => s + k.correct, 0),
      graded: done.reduce((s, k) => s + k.graded, 0),
      quizzesDone: done.length, others: ks.length,
    };
  }).sort((a, b) => (b.percent ?? -1) - (a.percent ?? -1) || b.correct - a.correct);
}

export function awards(c: Computed): Award[] {
  const P = pairs(c);
  const defPairs = P.filter((p) => p.definitive);
  const acc = accuracyRanking(c);
  const fmt = (n: number) => `${round1(n).toLocaleString("pt-BR")}%`;
  const list: Award[] = [];

  const bm = defPairs.length >= 2 ? topBy(defPairs, (p) => p.final) : [];
  list.push({ code: "bestie_match", title: "Bestie Match", subtitle: "a dupla mais compatível", emoji: "💞",
    winners: bm.map((p) => [p.a, p.b]), value: bm[0]?.final != null ? fmt(bm[0].final) : null, granted: bm.length > 0,
    reason: "Precisa de pelo menos duas duplas com resultado definitivo." });

  const fullExperts = acc.filter((a) => a.quizzesDone === a.others && a.others > 0);
  const fe = fullExperts.length >= 2 ? topBy(fullExperts, (a) => a.correct) : [];
  list.push({ code: "friendship_expert", title: "Friendship Expert", subtitle: "mais acertos sobre o grupo inteiro", emoji: "🎓",
    winners: fe.map((a) => [a.member]), value: fe[0] ? `${fe[0].correct} acertos` : null, granted: fe.length > 0,
    reason: "Precisa de pelo menos duas amigas que concluíram os quatro quizzes." });

  const readers = acc.filter((a) => a.quizzesDone >= 2);
  const mr = readers.length >= 2 ? topBy(readers, (a) => a.percent) : [];
  list.push({ code: "mind_reader", title: "Mind Reader", subtitle: "maior percentual médio de acertos", emoji: "🔮",
    winners: mr.map((a) => [a.member]), value: mr[0]?.percent != null ? fmt(mr[0].percent) : null, granted: mr.length > 0,
    reason: "Precisa de pelo menos duas amigas com dois ou mais quizzes concluídos." });

  const affPairs = P.filter((p) => c.compatDone.has(p.a) && c.compatDone.has(p.b) && p.affinity != null);
  const ss = affPairs.length >= 2 ? topBy(affPairs, (p) => p.affinity) : [];
  list.push({ code: "soul_sisters", title: "Soul Sisters", subtitle: "a dupla com maior afinidade", emoji: "👯‍♀️",
    winners: ss.map((p) => [p.a, p.b]), value: ss[0]?.affinity != null ? fmt(ss[0].affinity) : null, granted: ss.length > 0,
    reason: "Precisa de pelo menos três amigas com a compatibilidade concluída." });

  // Unexpected Match: resultado real − média das estimativas que as duas fizeram uma para a outra
  const est = (from: string, to: string) => {
    const p = c.raw.predictions.find((x) => x.member_id === from);
    const v = p?.estimates?.[to];
    return typeof v === "number" ? v : null;
  };
  const surprises = defPairs.map((p) => {
    const e = [est(p.a, p.b), est(p.b, p.a)].filter((x): x is number => x != null);
    if (!e.length || p.final == null) return null;
    return { p, diff: p.final - e.reduce((s, x) => s + x, 0) / e.length };
  }).filter((x): x is { p: Pair; diff: number } => !!x && x.diff > 0);
  const um = topBy(surprises, (s) => s.diff);
  list.push({ code: "unexpected_match", title: "Unexpected Match", subtitle: "o resultado real superou a previsão das duas", emoji: "🎁",
    winners: um.map((s) => [s.p.a, s.p.b]), value: um[0] ? `+${round1(um[0].diff).toLocaleString("pt-BR")} pontos` : null,
    granted: um.length > 0, reason: "Aparece quando alguma dupla definitiva supera as estimativas feitas em Previsões." });

  const mutuals = P.filter((p) => p.mutual && p.definitive);
  list.push({ code: "mutual_besties", title: "Mutual Besties", subtitle: "uma é o maior match da outra", emoji: "🫶",
    winners: mutuals.map((p) => [p.a, p.b]), value: mutuals.length ? `${mutuals.length} dupla(s)` : null, granted: mutuals.length > 0,
    reason: "Aparece quando duas amigas são, ao mesmo tempo, o maior match uma da outra." });

  const kPairs = defPairs.filter((p) => p.mutualKnowledge != null);
  const ud = kPairs.length >= 2 ? topBy(kPairs, (p) => p.mutualKnowledge) : [];
  list.push({ code: "unstoppable_duo", title: "The Unstoppable Duo", subtitle: "o maior conhecimento mútuo", emoji: "⚡",
    winners: ud.map((p) => [p.a, p.b]), value: ud[0]?.mutualKnowledge != null ? fmt(ud[0].mutualKnowledge) : null, granted: ud.length > 0,
    reason: "Precisa de pelo menos duas duplas com quizzes concluídos dos dois lados." });

  return list;
}

export interface PopularAnswer { question_id: string; prompt: string; category: string; answer: string; votes: number; total: number; members: string[] }
export function popularAnswers(c: Computed, limit = 8): PopularAnswer[] {
  const out: PopularAnswer[] = [];
  for (const q of c.raw.compat_questions) {
    if (q.type === "scale" || q.type === "open") continue;
    const rs = c.raw.compat_responses.filter((r) => r.question_id === q.id);
    if (rs.length < 2) continue;
    let best: PopularAnswer | null = null;
    for (const o of q.options) {
      const who = rs.filter((r) => r.option_ids.includes(o.id)).map((r) => r.member_id);
      if (!best || who.length > best.votes) best = { question_id: q.id, prompt: q.prompt, category: q.category, answer: o.label, votes: who.length, total: rs.length, members: who };
    }
    if (best && best.votes >= 2) out.push(best);
  }
  return out.sort((a, b) => b.votes / b.total - a.votes / a.total || b.votes - a.votes).slice(0, limit);
}

export interface QuestionStat { origin_id: string; prompt: string; owner: string; avg: number; guesses: number }
export function quizQuestionStats(c: Computed): QuestionStat[] {
  const map = new Map<string, { prompt: string; owner: string; sum: number; n: number }>();
  for (const a of c.raw.quiz_attempts) for (const x of a.answers) {
    if (x.score == null) continue;
    const key = `${a.target_id}:${x.origin_id}`;
    const s = map.get(key) ?? { prompt: x.prompt, owner: a.target_id, sum: 0, n: 0 };
    s.sum += Number(x.score); s.n++; map.set(key, s);
  }
  return [...map.entries()].map(([k, s]) => ({ origin_id: k, prompt: s.prompt, owner: s.owner, avg: round1((s.sum / s.n) * 100), guesses: s.n }));
}

/* ───────────────────────── Curiosidades da dupla (texto a partir dos dados) ───────────────────────── */

export function pairInsights(c: Computed, viewer: string, friend: string): string[] {
  const m = c.matches.get(`${viewer}:${friend}`);
  if (!m) return [];
  const V = c.memberById.get(viewer)!.display_name;
  const F = c.memberById.get(friend)!.display_name;
  const out: string[] = [];
  const aff = m.affinity;
  if (aff.compared > 0) {
    out.push(`Vocês deram exatamente a mesma resposta em ${aff.shared.length} de ${aff.compared} perguntas do teste de compatibilidade.`);
  }
  const rare = aff.shared.filter((s) => s.rare);
  if (rare.length) out.push(`Só vocês duas escolheram “${rare[0].answer}” em “${rare[0].prompt}”. Ninguém mais no grupo!`);
  if (aff.categories.length >= 2) {
    const best = aff.categories[0]; const worst = aff.categories[aff.categories.length - 1];
    out.push(`A maior sintonia está em ${best.category} (${fmtPct(best.score)}).`);
    if (worst.score < best.score) out.push(`Onde vocês mais se diferenciam: ${worst.category} (${fmtPct(worst.score)}). Assunto ótimo pra próxima conversa.`);
  }
  const vk = m.viewerKnowsFriend, fk = m.friendKnowsViewer;
  if (vk.graded) out.push(`${V} acertou ${vk.correct} de ${vk.graded} perguntas sobre a ${F}.`);
  if (fk.graded) out.push(`${F} acertou ${fk.correct} de ${fk.graded} perguntas sobre a ${V}.`);
  if (vk.percent != null && fk.percent != null) {
    if (Math.abs(vk.percent - fk.percent) < 5) out.push("Vocês se conhecem praticamente na mesma medida. Equilíbrio raro!");
    else out.push(`${vk.percent > fk.percent ? V : F} está um passo à frente no quesito “sei tudo sobre você”.`);
  }
  const pv = c.raw.predictions.find((p) => p.member_id === viewer);
  const pf = c.raw.predictions.find((p) => p.member_id === friend);
  if (pv?.predicted_member_id === friend && pf?.predicted_member_id === viewer) out.push("As duas apostaram uma na outra como maior match. ♡");
  else if (pv?.predicted_member_id === friend) out.push(`${V} apostou na ${F} como maior match.`);
  else if (pf?.predicted_member_id === viewer) out.push(`${F} apostou na ${V} como maior match.`);
  if (m.mutual) out.push("Match recíproco: uma é o maior match da outra.");
  return out;
}

export const fmtPct = (n: number | null | undefined) =>
  n == null ? "—" : `${(Math.round(n * 10) / 10).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
