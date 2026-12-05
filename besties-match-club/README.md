# Besties Match Club ♡

*How well do we really know each other?*

Clube secreto de quizzes para cinco melhores amigas: Hay, Sara, Bre, Tory e Maddy. Cada uma monta o próprio quiz secreto, responde o das outras, faz o teste de compatibilidade e, na revelação, descobre quem é a sua bestie match.

Stack: Next.js 15 (App Router) + TypeScript + Tailwind 4 + Motion, com Supabase (Postgres, Auth, Storage, Realtime e uma Edge Function). Todos os dados ficam no banco e sincronizam entre os celulares. Gabaritos e correção ficam só no servidor.

---

## 1. Rodando no computador

Requisitos: Node 20+, Docker (para o Supabase local) e `psql` se quiser rodar os testes de banco.

```bash
cd besties-match-club
npm install
npm run db:start                     # sobe o Supabase local e aplica as migrations + seed
npx supabase functions serve --no-verify-jwt   # em outro terminal: Edge Function de convites
cp .env.example .env.local           # preencha com a URL e a publishable key que o db:start mostrou
npm run dev                          # http://localhost:3000
```

Para criar a primeira conta (a da Hay) localmente:

```bash
psql postgresql://postgres:postgres@127.0.0.1:54322/postgres -Atc \
  "select public._create_invite(id, null) from members where slug='hay'"
```

Abra `http://localhost:3000/convite/<token que apareceu>`.

### Testes

| comando | o que cobre |
|---|---|
| `npm test` | algoritmo de pontuação (13 casos, inclui o exemplo do briefing 90/85/95 → 90) |
| `npm run test:db` | fluxo completo no Postgres: RLS, versões, empates, parciais, permissões, congelamento (55 verificações) |
| `npm run test:e2e` | navegador real em tamanho de iPhone: convites das 5, editor, quizzes, compatibilidade, correção manual, previsão, privacidade, revelação, imagem para compartilhar, tempo real, perfil, foto, troca e redefinição de senha, todas as páginas (87 verificações) |

O e2e precisa do app rodando em produção local (`npm run build && npm start`), do Supabase local recém-resetado (`npm run db:reset`) e da Edge Function servida. As capturas ficam em `e2e/screens/`.

---

## 2. Publicando (Supabase + Vercel)

### 2.1 Supabase

1. Crie um projeto em [supabase.com](https://supabase.com) (região `South America (São Paulo)` fica mais rápida para vocês).
2. Aplique as migrations, de uma das formas:
   - pela CLI: `npx supabase link --project-ref SEU_REF` e depois `npx supabase db push`;
   - ou cole no **SQL Editor**, nessa ordem, `supabase/migrations/20261205000001_schema.sql` e `supabase/migrations/20261205000002_seed_club.sql`.
3. Publique a Edge Function:
   ```bash
   npx supabase functions deploy club-auth --no-verify-jwt
   ```
   Ela recebe a service role automaticamente do Supabase. Nenhuma chave secreta vai para a Vercel.
4. Em **Authentication → Sign In / Providers → Email**: desligue **Allow new users to sign up**. Só entra quem tem convite.
5. Em **Authentication → URL Configuration**:
   - **Site URL**: a URL da Vercel (ex.: `https://besties-match-club.vercel.app`);
   - **Redirect URLs**: `https://SEU-DOMINIO/**`.
6. Em **Authentication → Emails → Reset Password**, troque o link do modelo por:
   ```
   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/redefinir-senha
   ```
   Assim o link de “esqueci a senha” funciona mesmo se ela abrir o e-mail em outro aparelho.
7. (Opcional, recomendado) **Project Settings → Auth → SMTP**: configure um SMTP próprio (Resend, Brevo etc.). O SMTP padrão do Supabase manda poucos e-mails por hora. Sem SMTP, a Hay ainda consegue gerar um link de nova senha no painel e mandar pelo WhatsApp.
8. Copie em **Project Settings → API**: a *Project URL* e a *publishable key* (`sb_publishable_…`).

### 2.2 Vercel

1. Importe o repositório na Vercel.
2. **Root Directory**: `besties-match-club` (o repositório tem outro projeto na raiz).
3. Variáveis de ambiente (Production e Preview):

   | nome | valor |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL do Supabase |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | publishable key |
   | `NEXT_PUBLIC_SITE_URL` | URL final do site, sem barra no fim |

4. Deploy. Se trocar de domínio depois, atualize `NEXT_PUBLIC_SITE_URL` e as URLs do passo 2.1.5.

### 2.3 Primeiro acesso

No **SQL Editor** do Supabase:

```sql
select 'https://SEU-DOMINIO/convite/' || public._create_invite(id, null) from members where slug = 'hay';
```

A Hay abre o link, cria e-mail e senha e cai direto no perfil. A partir daí, tudo é pelo app.

---

## 3. Configurando as cinco contas

1. Hay entra em **Mais → Painel da Hay → Integrantes**.
2. Em cada amiga, **Gerar convite** → **Enviar no WhatsApp**. O link é pessoal, vale 14 dias e só funciona uma vez (gerar outro invalida o anterior).
3. Cada uma abre o envelope, escolhe e-mail e senha e já entra. No **Meu perfil** ela troca foto, emoji, cor e apelido.
4. Esqueceu a senha? Ela pode usar “esqueci minha senha” na tela de login, ou a Hay gera **Link de nova senha** no painel (vale 1 hora).
5. Pelo painel a Hay também renomeia, pausa ou reativa o acesso e passa a coroa de administradora para outra pessoa (sempre fica pelo menos uma admin).

Ser admin **não** dá acesso aos gabaritos das outras: o banco bloqueia isso para todo mundo, inclusive para a Hay.

---

## 4. Editando perguntas e personalizando

### Meu quiz (cada uma no seu)

- O rascunho já vem com as 45 perguntas padrão. As alternativas ficam vazias, porque só a dona sabe as respostas.
- Toque numa pergunta para editar o texto, a categoria, o formato (múltipla escolha, verdadeiro ou falso, escolha por imagem, resposta aberta, escala de 1 a 5, várias respostas), a imagem e as alternativas. Marque a certa no ♡.
- Resposta aberta: cadastre as **respostas aceitas** (a comparação ignora maiúsculas, acentos e pontuação) e, se quiser, ligue a **correção manual**. Tudo que não bater cai na aba **Respostas** para ela decidir “Vale!” ou “Não vale”. Nenhuma IA decide acerto.
- Dá para duplicar, reordenar, desativar e excluir perguntas, e puxar outras do **Banco de ideias**. Tudo é salvo sozinho.
- **Publicar** cria uma nova versão. Quem já respondeu continua ligada à versão que respondeu. Na aba **Versões** fica o histórico.
- Para publicar, o quiz precisa de pelo menos 3 perguntas ativas e completas. O botão “desativar as incompletas” resolve num toque.

### Painel da Hay

| aba | o que faz |
|---|---|
| Visão geral | progresso da rodada (quem publicou, quem respondeu o quê) sem mostrar respostas |
| Rodadas | criar rodada, horário de liberação automática, liberar agora, encerrar e congelar, arquivar |
| Integrantes | convites, links de senha, nomes, permissões, pausar acesso |
| Compatibilidade | editar o questionário compartilhado e publicar uma versão nova (vale para as próximas rodadas) |
| Sugestões | aprovar ou recusar perguntas sugeridas pelas meninas |
| Banco | perguntas padrão e sugestões que aparecem no Banco de ideias |
| Configurações | nome do clube, textos da abertura e da revelação, cor de destaque, pesos do cálculo, funções ligadas e desligadas |

Pesos e versão da compatibilidade valem **só para rodadas novas**. Rodadas encerradas ficam congeladas e nunca são recalculadas.

### Visual

- Paleta e fontes: `src/app/globals.css` (bloco `@theme`) e `src/app/layout.tsx`.
- Cores e emojis iniciais de cada uma: `supabase/migrations/20261205000002_seed_club.sql` (depois de publicado, cada uma muda no perfil).
- Textos de carregamento, conquistas e notificações: `src/lib/catalog.ts`.

---

## 5. Como o match é calculado

Tudo é calculado em porcentagem de 0 a 100 e só compara respostas da **mesma versão**.

### Afinidade (teste de compatibilidade)

Para cada pergunta que **as duas** responderam:

| formato | pontuação da pergunta |
|---|---|
| escolha única, verdadeiro ou falso, imagem | 1 se escolheram a mesma alternativa, 0 se não |
| escala 1 a 5 | `1 − |a − b| / 4` (mesma nota = 1, um ponto de diferença = 0,75) |
| várias respostas | alternativas em comum ÷ alternativas escolhidas por pelo menos uma das duas |

Afinidade = média dessas pontuações × 100. Pergunta que uma delas não respondeu simplesmente não entra na conta (não vira erro).

### Seus acertos e acertos dela (quiz secreto)

Cada resposta recebe uma nota de 0 a 1 no servidor, comparando com o gabarito da dona:

- escolha única, verdadeiro ou falso, imagem: certo ou errado;
- várias respostas: alternativas certas em comum ÷ todas as alternativas envolvidas;
- escala: `1 − distância / 4`;
- aberta: 1 se bater com uma resposta aceita; senão fica pendente (se houver correção manual) ou 0.

Acerto = soma das notas ÷ perguntas corrigidas × 100, usando a última tentativa concluída.

### Nota final

```
match = Afinidade × 0,50 + Seus acertos × 0,25 + Acertos dela × 0,25
```

Exemplo: afinidade 90, você acertou 85, ela acertou 95 → `45 + 21,25 + 23,75 = 90`.

Se faltar uma parte, os pesos das partes existentes são redistribuídos proporcionalmente e o resultado aparece como **provisório**, dizendo o que falta. O resultado só é **definitivo** quando as duas concluíram a compatibilidade, os dois quizzes foram respondidos e não há resposta aberta pendente.

- **Empates** (diferença menor que 0,05 ponto) aparecem como empate, sem desempate inventado.
- **Pares não são exclusivos**: duas pessoas podem ter a mesma bestie match.
- **Match recíproco** é quando uma é a maior match da outra e vice-versa.
- Os prêmios do Friendship Awards só aparecem quando existem dados suficientes para eles.

O código está em `src/lib/scoring.ts` (exibição) e na função `grade_answer` do banco (correção).

---

## 6. Segurança e privacidade

- Cadastro público desligado. Conta só nasce por convite, e o convite é consumido dentro de uma Edge Function com a service role (que nunca vai para o navegador nem para a Vercel).
- **RLS em todas as tabelas.** Gabarito (`answer_keys`) só é legível pela dona. Notas só são legíveis pela dona do quiz até a revelação.
- Os dados da rodada (respostas das outras, gabaritos e notas) só saem do banco pela função `get_round_raw`, que se recusa a responder antes da liberação. Ao encerrar, a rodada é congelada em `frozen_raw`, coluna que o cliente nem consegue selecionar.
- Ninguém consegue mudar o próprio papel, grupo ou conta vinculada (trigger de proteção), e todas as ações de admin conferem a permissão no servidor.
- Fotos ficam num bucket privado. O app entrega as imagens por `/media/...` usando a sessão de quem está logada.

---

## 7. Estrutura

```
src/app/(auth)        login, convite, recuperar e redefinir senha
src/app/(club)        todas as páginas do clube (home, perfil, quizzes, resultados, admin…)
src/app/auth          callback, confirmação de link e saída
src/app/media         proxy das imagens privadas
src/components        interface compartilhada (editor, player, avatar, enfeites…)
src/lib               cálculo, tipos, Supabase, sons, textos
supabase/migrations   schema, RLS, funções e seed do clube
supabase/functions    Edge Function club-auth (convites e links de senha)
supabase/tests        teste de fluxo do banco
e2e                   teste no navegador
```
