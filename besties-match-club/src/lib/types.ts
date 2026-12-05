import type { QuestionType, Weights } from "./scoring";

export type { QuestionType, Weights };

export interface Member {
  id: string; slug: string; display_name: string; nickname: string | null; bio: string | null;
  emoji: string; color: string; avatar_path: string | null; role: "admin" | "member";
  is_active: boolean; position: number; joined_at: string | null;
}

export interface GroupSettings {
  texts?: { opening?: string; welcome?: string; reveal_intro?: string; reveal_question?: string };
  theme?: { accent?: string; paper?: string };
  features?: { predictions?: boolean; memories?: boolean; universe?: boolean; awards?: boolean; music?: boolean; sounds?: boolean };
  default_weights?: Weights;
}
export interface Group { id: string; name: string; slogan: string; settings: GroupSettings }

export interface Round {
  id: string; number: number; title: string; status: "open" | "revealed" | "closed"; archived: boolean;
  compat_version_id: string; weights: Weights; release_at: string | null; revealed_at: string | null;
  closed_at: string | null; created_at: string;
}
export const ROUND_COLS = "id, number, title, status, archived, compat_version_id, weights, release_at, revealed_at, closed_at, created_at";
export const MEMBER_COLS = "id, slug, display_name, nickname, bio, emoji, color, avatar_path, role, is_active, position, joined_at";

export interface Option { id: string; question_id: string; position: number; label: string; image_path: string | null }
export interface Question {
  id: string; quiz_version_id: string | null; compat_version_id: string | null; position: number; category: string;
  type: QuestionType; prompt: string; image_path: string | null; scale_min: number; scale_max: number;
  scale_min_label: string | null; scale_max_label: string | null; manual_review: boolean; is_active: boolean;
  origin_id: string | null; question_options: Option[];
}
export const QUESTION_SELECT = "id, quiz_version_id, compat_version_id, position, category, type, prompt, image_path, scale_min, scale_max, scale_min_label, scale_max_label, manual_review, is_active, origin_id, question_options(id, question_id, position, label, image_path)";

export interface AnswerKey { question_id: string; option_ids: string[]; scale_value: number | null; accepted_texts: string[] }

export interface Progress {
  round_id: string; compat_total: number;
  members: { member_id: string; compat_answered: number; compat_submitted: boolean; predicted: boolean; quiz_version: number | null; quiz_questions: number }[];
  pairs: { guesser_id: string; target_id: string; status: "in_progress" | "completed"; answered: number; total: number; version: number; last_activity_at: string; completed_at: string | null }[];
}

export interface NotificationRow {
  id: string; actor_id: string | null; type: string; payload: Record<string, unknown>; created_at: string; read_at: string | null;
}

export function isReleased(r: Pick<Round, "status" | "release_at"> | null | undefined) {
  if (!r) return false;
  return r.status === "revealed" || r.status === "closed" || (!!r.release_at && new Date(r.release_at).getTime() <= Date.now());
}

export const TYPE_LABELS: Record<QuestionType, string> = {
  single: "Múltipla escolha",
  true_false: "Verdadeiro ou falso",
  image_choice: "Seleção de imagens",
  open: "Resposta aberta",
  scale: "Escala de 1 a 5",
  multi: "Várias alternativas",
};

export const QUIZ_CATEGORIES = ["O básico sobre mim", "Minha personalidade", "Sonhos e futuro", "Perguntas engraçadas", "Amizade"];
export const COMPAT_CATEGORIES = ["Personalidade", "Gostos", "Hábitos", "Estilo de vida", "Humor", "Sonhos", "Preferências", "Comportamento", "Amizade", "Hipotéticas", "Carinho", "Estética", "Música", "Filmes", "Conflitos", "Diversão"];

export const mediaUrl = (path: string | null | undefined) => (path ? `/media/${path}` : null);

/** "Rodada 2 · Férias" (sem repetir quando o nome já começa com "Rodada"). */
export function roundLabel(r: { number: number; title: string }) {
  return /^rodada\b/i.test(r.title.trim()) ? r.title : `Rodada ${r.number} · ${r.title}`;
}
