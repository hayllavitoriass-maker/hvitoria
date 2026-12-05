// Textos de conquistas e notificações (gerados a partir de ações reais registradas no banco).

export const ACHIEVEMENTS: Record<string, { title: string; desc: string; emoji: string }> = {
  welcome: { title: "Membro oficial", desc: "Entrou no clube com o convite secreto", emoji: "🔑" },
  photo_ready: { title: "Pronta pra foto", desc: "Colocou uma foto no perfil", emoji: "📸" },
  quiz_author: { title: "Diário aberto", desc: "Publicou o próprio quiz", emoji: "📖" },
  quiz_remix: { title: "Nova temporada", desc: "Publicou uma nova versão do quiz", emoji: "✨" },
  first_guess: { title: "Primeiro palpite", desc: "Concluiu o quiz de uma amiga", emoji: "💌" },
  all_four: { title: "Conhece todas", desc: "Respondeu os quizzes das quatro amigas na mesma rodada", emoji: "🫶" },
  soul_search: { title: "Alma revelada", desc: "Concluiu o teste de compatibilidade", emoji: "🔮" },
  memory_keeper: { title: "Guardiã das memórias", desc: "Postou no mural do grupo", emoji: "🖼️" },
  idea_girl: { title: "Ideia aprovada", desc: "Teve uma pergunta sugerida aprovada para o grupo", emoji: "💡" },
};

/** Conquistas derivadas dos resultados (calculadas na hora a partir da rodada liberada). */
export const RESULT_BADGES: Record<string, { title: string; desc: string; emoji: string }> = {
  perfect_score: { title: "Gabaritou!", desc: "Acertou 100% do quiz de uma amiga", emoji: "💯" },
  fortune_teller: { title: "Vidente", desc: "Acertou a previsão do próprio match", emoji: "🔮" },
  mutual: { title: "Recíproco", desc: "É o maior match de quem é o seu maior match", emoji: "🫶" },
};

type Actor = { display_name: string } | undefined;

export function notificationText(type: string, actor: Actor, payload: Record<string, unknown>): { text: string; href: string; emoji: string } {
  const n = actor?.display_name ?? "Alguém";
  switch (type) {
    case "quiz_published": return { text: `${n} adicionou novas perguntas! O quiz dela está no ar.`, href: "/quiz", emoji: "📖" };
    case "quiz_updated": return { text: `${n} publicou a versão ${payload.version} do quiz dela.`, href: "/quiz", emoji: "✨" };
    case "answered_your_quiz": return { text: `${n} terminou seu quiz!`, href: "/meu-quiz?aba=respostas", emoji: "💌" };
    case "compat_completed": return { text: `${n} concluiu o teste de compatibilidade.`, href: "/compatibilidade", emoji: "🔮" };
    case "compat_updated": return { text: `${n} atualizou suas respostas!`, href: "/compatibilidade", emoji: "📝" };
    case "ready_for_match": return { text: `${n} está pronta para descobrir seu match!`, href: "/resultados", emoji: "💘" };
    case "achievement": {
      const a = ACHIEVEMENTS[String(payload.code)];
      return { text: `${n} desbloqueou uma conquista${a ? `: ${a.title}` : ""}!`, href: "/awards", emoji: a?.emoji ?? "🏅" };
    }
    case "achievement_self": {
      const a = ACHIEVEMENTS[String(payload.code)];
      return { text: `Você desbloqueou “${a?.title ?? "uma conquista"}”!`, href: "/perfil", emoji: a?.emoji ?? "🏅" };
    }
    case "round_new": return { text: `Uma nova rodada está disponível! (Rodada ${payload.number})`, href: "/", emoji: "🎀" };
    case "results_released": return { text: `Os resultados da Rodada ${payload.number} saíram! Vem ver seu match.`, href: "/resultados", emoji: "💞" };
    case "memory_new": return { text: `${n} ${payload.kind === "photo" ? "postou uma foto" : "deixou um recadinho"} no mural.`, href: "/mural", emoji: "🖼️" };
    case "member_joined": return { text: `${n} entrou no clube! ♡`, href: "/", emoji: "🔑" };
    case "suggestion_new": return { text: `${n} sugeriu uma pergunta: “${payload.prompt}”`, href: "/admin?aba=sugestoes", emoji: "💡" };
    case "suggestion_approved": return { text: `Sua sugestão “${payload.prompt}” foi aprovada!`, href: "/compatibilidade", emoji: "💡" };
    case "suggestion_rejected": return { text: `Sua sugestão “${payload.prompt}” ficou para uma próxima.`, href: "/compatibilidade", emoji: "🗂️" };
    default: return { text: "Novidade no clube!", href: "/notificacoes", emoji: "♡" };
  }
}

export const LOADING_LINES = [
  "Abrindo o diário secreto…",
  "Colando as polaroids…",
  "Trançando as pulseirinhas…",
  "Lendo as cartinhas com cuidado…",
  "Passando gloss antes da revelação…",
  "Contando os coraçõezinhos…",
  "Separando os adesivos favoritos…",
];

export function timeAgo(iso: string) {
  const s = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "agora";
  const m = Math.round(s / 60); if (m < 60) return `há ${m} min`;
  const h = Math.round(m / 60); if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24); if (d < 7) return `há ${d} d`;
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}
