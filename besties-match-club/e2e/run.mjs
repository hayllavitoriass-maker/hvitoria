// Teste ponta a ponta no navegador (Playwright + Supabase local).
// Pré-requisitos: `npx supabase start`, `npx supabase functions serve --no-verify-jwt`,
// `npx supabase db reset`, app rodando em http://127.0.0.1:3000 (next build && next start).
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
import { mkdirSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const { createClient } = require("@supabase/supabase-js");

const BASE = process.env.E2E_BASE ?? "http://127.0.0.1:3000";
const SB_URL = "http://127.0.0.1:54321";
const SB_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";
const DB = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const SHOTS = new URL("./screens/", import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });

const NAMES = ["hay", "sara", "bre", "tory", "maddy"];
const PW = (s) => `senha-${s}-2026`;
const EMAIL = (s) => `${s}@teste.local`;

let fails = 0, passes = 0;
const ok = (cond, msg) => { if (cond) { passes++; console.log("  ✓", msg); } else { fails++; console.log("  ✗", msg); } };
const sql = (q) => execSync(`psql "${DB}" -Atc ${JSON.stringify(q)}`).toString().trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch();
const phone = { ...devices["iPhone 13"], deviceScaleFactor: 1, locale: "pt-BR", timezoneId: "America/Sao_Paulo" };
const pages = {};
const errors = [];

async function newPage(slug) {
  const ctx = await browser.newContext(phone);
  await ctx.addInitScript(() => { try { sessionStorage.setItem("bmc:intro", "1"); sessionStorage.setItem("bmc:intro-login", "1"); } catch {} });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  // rolagem suave atrapalha o cálculo de clique do Playwright
  await ctx.addInitScript(() => document.addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = "html{scroll-behavior:auto!important}"; document.head.appendChild(st); }));
  page.on("pageerror", (e) => errors.push(`[${slug}] pageerror ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error" && !/favicon|Failed to load resource.*(401|406)/.test(m.text())) errors.push(`[${slug}] console ${m.text().slice(0, 240)}`); });
  page.on("response", async (r) => { if (r.status() >= 500 || r.status() === 400) errors.push(`[${slug}] HTTP ${r.status()} ${r.request().method()} ${r.url().slice(0, 140)} ${r.status() === 400 ? (await r.text().catch(() => "")).slice(0, 160) : ""}`); });
  pages[slug] = page;
  return page;
}
// rola a página inteira antes da captura para disparar as animações de entrada (whileInView)
async function shot(page, name) {
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 300) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } scrollTo(0, 0); }).catch(() => {});
  await sleep(500);
  await page.screenshot({ path: `${SHOTS}${name}.png`, fullPage: true }).catch(() => {});
}

async function skipIntro(page) {
  const b = page.getByRole("button", { name: /^pular$/i });
  if (await b.isVisible().catch(() => false)) await b.click();
}

async function acceptInvite(page, url, slug) {
  await page.goto(url);
  await page.getByRole("button", { name: /Abrir a cartinha|convite secreto/i }).click();
  await page.fill("#email", EMAIL(slug));
  await page.fill("#pw", PW(slug));
  await page.fill("#pw2", PW(slug));
  await page.getByRole("button", { name: "Entrar no clube" }).click();
  await page.waitForURL(/\/perfil/, { timeout: 20000 });
}

const RESUME = process.env.E2E_RESUME === "1"; // pula 1-5 (banco já populado por uma execução anterior)
let hay;
async function login(slug) {
  const p = await newPage(slug);
  await p.goto(`${BASE}/entrar`);
  await p.fill("#email", EMAIL(slug)); await p.fill("#password", PW(slug));
  await p.getByRole("button", { name: /Entrar/ }).click();
  await p.waitForURL((u) => !u.pathname.startsWith("/entrar"), { timeout: 20000 });
  return p;
}
if (RESUME) { for (const s of NAMES) await login(s); hay = pages.hay; }
else {
// ---------- 1. convites e contas ----------
console.log("\n1. Convites e contas");
const hayToken = sql("select public._create_invite(id, null) from members where slug='hay'");
hay = await newPage("hay");
await acceptInvite(hay, `${BASE}/convite/${hayToken}`, "hay");
ok(hay.url().includes("/perfil"), "Hay criou a conta pelo convite e caiu no perfil");
await shot(hay, "01-hay-perfil-boas-vindas");

// convite já usado é recusado
await hay.context().clearCookies();
await hay.goto(`${BASE}/convite/${hayToken}`);
ok(await hay.getByText(/expirou|já foi usado|inválido/i).first().isVisible(), "Convite usado não abre de novo");
// login normal
await hay.goto(`${BASE}/entrar`);
await skipIntro(hay);
await hay.fill("#email", EMAIL("hay"));
await hay.fill("#password", "senha-errada-123");
await hay.getByRole("button", { name: /Entrar/ }).click();
ok(await hay.getByRole("alert").first().isVisible({ timeout: 8000 }).catch(() => false), "Senha errada mostra erro");
await hay.fill("#password", PW("hay"));
await hay.getByRole("button", { name: /Entrar/ }).click();
await hay.waitForURL((u) => !u.pathname.startsWith("/entrar"), { timeout: 20000 });
ok(true, "Hay entrou com e-mail e senha");

await hay.goto(`${BASE}/admin?aba=integrantes`);
const inviteUrls = {};
for (const s of NAMES.slice(1)) {
  const name = s[0].toUpperCase() + s.slice(1);
  const card = hay.locator("section.paper").filter({ has: hay.getByLabel(`Nome de exibição de ${name}`) });
  await sleep(1200);
  await card.getByRole("button", { name: /Gerar convite/ }).scrollIntoViewIfNeeded();
  await card.getByRole("button", { name: /Gerar convite/ }).click();
  const urlText = await card.locator("p.font-mono").textContent({ timeout: 15000 });
  inviteUrls[s] = urlText.trim();
}
ok(Object.values(inviteUrls).every((u) => /\/convite\/[a-f0-9]{48}$/.test(u)), "Hay gerou os 4 convites no painel");
await shot(hay, "02-admin-integrantes");

for (const s of NAMES.slice(1)) {
  const p = await newPage(s);
  await acceptInvite(p, inviteUrls[s].replace(/^https?:\/\/[^/]+/, BASE), s);
}
ok(Number(sql("select count(*) from members where user_id is not null")) === 5, "As 5 integrantes têm conta vinculada");

// ---------- 2. editor: cada uma publica o próprio quiz ----------
console.log("\n2. Editor do Meu quiz");
async function openQ(page, prompt) {
  const li = page.locator("li").filter({ hasText: prompt }).first();
  const head = li.locator("button[aria-expanded]").first();
  if ((await head.getAttribute("aria-expanded")) !== "true") await head.click();
  return li;
}
async function publishQuiz(page, slug, i) {
  await page.goto(`${BASE}/meu-quiz`);
  await page.getByText("Qual é a minha cor favorita?").first().waitFor();
  // Q1: escreve 4 alternativas e marca a certa
  let li = await openQ(page, "Qual é a minha cor favorita?");
  const colors = ["Rosa", "Lilás", "Azul", "Verde"];
  for (let k = 0; k < 4; k++) await li.getByLabel(`Alternativa ${"ABCD"[k]}`).fill(colors[k]);
  await li.getByRole("button", { name: /Marcar como certa|Resposta certa/ }).nth(i % 4).click();
  await sleep(300);
  // perguntas com alternativas prontas
  for (const [prompt, pick] of [["Sou mais introvertida ou extrovertida?", i % 3], ["Qual é a minha linguagem de amor?", i % 5], ["Que tipo de mensagem eu mais envio no grupo?", (i + 1) % 5], ["Qual seria meu papel em uma viagem com as men", (i + 2) % 5]]) {
    li = await openQ(page, prompt);
    await li.getByRole("button", { name: /Marcar como certa|Resposta certa/ }).nth(pick).click();
    await sleep(250);
  }
  // aberta com resposta aceita
  li = await openQ(page, "Qual frase eu mais falo?");
  await li.locator("#acc").fill(["partiu", "socorro", "amiga", "gente", "aff"][i]);
  await li.getByRole("button", { name: "Adicionar resposta aceita" }).click();
  await sleep(400);
  // múltipla escolha virando escala: troca o formato da Q38
  li = await openQ(page, "Como eu demonstro carinho pelas minhas amigas");
  await li.locator("select").selectOption("scale");
  await sleep(300);
  await li.getByRole("button", { name: String((i % 5) + 1), exact: true }).click();
  await sleep(300);
  // as amigas desativam as abertas de correção manual; a Hay mantém e corrige na mão depois
  if (i > 0) for (const prompt of ["Qual é a minha maior inseguran", "Qual é a minha memória favorita com o grupo"]) {
    li = await openQ(page, prompt);
    await li.getByRole("button", { name: /^desativar$/ }).click();
    await sleep(300);
  }
  await page.getByRole("button", { name: "desativar as incompletas" }).click();
  await sleep(1200);
  // espera salvar e publica
  const pub = page.getByRole("button", { name: /^Publicar/ });
  await pub.waitFor();
  for (let t = 0; t < 20 && !(await pub.isEnabled()); t++) await sleep(300);
  await pub.click();
  await page.getByText(/Versão 1 publicada/).waitFor({ timeout: 15000 });
  if (i === 0) await shot(page, "03-meu-quiz-publicado");
}
for (const [i, s] of NAMES.entries()) {
  try { await publishQuiz(pages[s], s, i); ok(true, `${s} publicou o quiz pelo editor`); }
  catch (e) { ok(false, `${s} publicou o quiz pelo editor: ${e.message.split("\n")[0]}`); await shot(pages[s], `ERR-editor-${s}`); }
}
console.log("  versões:", sql("select m.slug||':'||count(q.*) from quiz_versions v join quizzes z on z.id=v.quiz_id join members m on m.id=z.member_id join questions q on q.quiz_version_id=v.id and q.is_active where v.status='published' group by m.slug order by 1").replace(/\n/g, " "));

// ---------- 3. quizzes das amigas ----------
console.log("\n3. Jogando os quizzes");
async function playStepper(page, seed, finishRe, maxSteps = 90) {
  let last = "";
  for (let step = 0; step < maxSteps; step++) {
    const finish = page.getByRole("button", { name: finishRe });
    const card = page.locator(".paper.paper-lined").first();
    // espera a próxima carta assentar (ou o botão final aparecer)
    for (let t = 0; t < 40; t++) {
      if (await finish.isVisible().catch(() => false)) { await finish.click(); return true; }
      const title = await card.locator("h2").textContent({ timeout: 500 }).catch(() => "");
      if (title && title !== last && await card.locator("[role=radio],[role=checkbox],input[id^=open-]").first().isVisible().catch(() => false)) { last = title; break; }
      await sleep(250);
    }
    await sleep(450);
    const radios = card.getByRole("radio");
    const checks = card.getByRole("checkbox");
    const text = card.locator("input[id^=open-]");
    const next = page.getByRole("button", { name: /próxima/ });
    if (await text.count()) {
      await text.fill(["Partiu!", "socorro", "amiga do céu", "gente", "aff"][seed % 5]);
      await next.click();
    } else if (await checks.count()) {
      const n = await checks.count();
      await checks.nth(seed % n).click(); await checks.nth((seed + 1) % n).click();
      await next.click();
    } else {
      const n = await radios.count();
      await radios.nth((seed + step) % n).click();
    }
  }
  return false;
}
for (const [i, s] of NAMES.entries()) {
  const page = pages[s];
  for (const f of NAMES) {
    if (f === s) continue;
    if (s === "maddy" && f === "tory") continue; // parcial proposital
    try {
      await page.goto(`${BASE}/quiz/${f}`);
      await page.getByRole("button", { name: /Abrir o envelope/ }).click();
      const done = await playStepper(page, i + f.length, /Enviar respostas/);
      await page.getByText("Enviado!").waitFor({ timeout: 10000 });
      ok(done, `${s} respondeu o quiz da ${f}`);
      if (s === "sara" && f === "hay") await shot(page, "04-quiz-enviado");
    } catch (e) { ok(false, `${s} respondeu o quiz da ${f}: ${e.message.split("\n")[0]}`); await shot(page, `ERR-quiz-${s}-${f}`); }
  }
}
await pages.sara.goto(`${BASE}/quiz`); await shot(pages.sara, "05-quiz-lista");

// correção manual das abertas: cada uma decide no próprio quiz
let graded = 0;
for (const s of NAMES) {
  const page = pages[s];
  await page.goto(`${BASE}/meu-quiz?aba=respostas`);
  await sleep(800);
  if (s === "hay") await shot(page, "05b-correcoes");
  for (let t = 0; t < 30; t++) {
    const yes = page.getByRole("button", { name: /Vale! ♡/ }).first();
    if (!(await yes.isVisible().catch(() => false))) break;
    await (t % 3 === 0 ? page.getByRole("button", { name: /Não vale/ }).first() : yes).click();
    graded++; await sleep(700);
  }
}
ok(graded > 0 && sql("select count(*) from answer_grades where status='pending'") === "0", `${graded} respostas abertas corrigidas na mão pelas donas dos quizzes`);

// ---------- 4. compatibilidade ----------
console.log("\n4. Teste de compatibilidade");
for (const [i, s] of NAMES.entries()) {
  if (s === "maddy") continue; // Maddy fica sem concluir: resultado provisório
  const page = pages[s];
  try {
    await page.goto(`${BASE}/compatibilidade`);
    const done = await playStepper(page, i, /Concluir o teste/);
    await sleep(1500);
    ok(done && sql(`select count(*) from compat_submissions cs join members m on m.id=cs.member_id where m.slug='${s}'`) === "1", `${s} concluiu a compatibilidade`);
  } catch (e) { ok(false, `${s} concluiu a compatibilidade: ${e.message.split("\n")[0]}`); await shot(page, `ERR-compat-${s}`); }
}
await shot(pages.hay, "06-compat-concluido");
// Maddy responde só um pedaço
await pages.maddy.goto(`${BASE}/compatibilidade`);
await playStepper(pages.maddy, 1, /Concluir o teste/, 6);
await sleep(1500);
ok(Number(sql("select count(*) from compat_responses r join members m on m.id=r.member_id where m.slug='maddy'")) >= 4, "Rascunho da compatibilidade salvo automaticamente (Maddy)");

// ---------- 5. previsão ----------
console.log("\n5. Previsões");
await pages.sara.goto(`${BASE}/previsoes`);
await pages.sara.getByRole("radiogroup", { name: "Sua aposta" }).getByRole("radio").first().click().catch(async () => {
  await pages.sara.getByRole("radiogroup", { name: "Sua aposta" }).locator("button").first().click();
});
await pages.sara.getByRole("button", { name: /Registrar minha aposta/ }).click();
await sleep(1500);
ok(sql("select count(*) from predictions p join members m on m.id=p.member_id where m.slug='sara'") === "1", "Sara registrou a aposta");
await shot(pages.sara, "07-previsoes");

}

// ---------- 6. privacidade (cliente do navegador com a sessão da Sara) ----------
console.log("\n6. Privacidade dos gabaritos");
const sbSara = createClient(SB_URL, SB_KEY, { auth: { persistSession: false } });
await sbSara.auth.signInWithPassword({ email: EMAIL("sara"), password: PW("sara") });
const saraId = sql("select id from members where slug='sara'");
const { data: keys } = await sbSara.from("answer_keys").select("question_id, questions!inner(quiz_versions!inner(quizzes!inner(member_id)))");
ok(Array.isArray(keys) && keys.length > 0 && keys.every((k) => k.questions.quiz_versions.quizzes.member_id === saraId), `Sara só enxerga os próprios gabaritos (${keys?.length ?? 0} linhas, todas dela)`);
const { data: grades } = await sbSara.from("answer_grades").select("answer_id");
const myTargetGrades = Number(sql(`select count(*) from answer_grades g join quiz_answers qa on qa.id=g.answer_id join quiz_attempts a on a.id=qa.attempt_id where a.target_id='${saraId}'`));
ok((grades ?? []).length === myTargetGrades, "Notas visíveis só do quiz dela");
const roundId = sql("select id from rounds where status='open' limit 1");
const raw = await sbSara.rpc("get_round_raw", { p_round: roundId });
ok(!!raw.error || raw.data == null, "Resultados da rodada bloqueados antes da revelação");
const fr = await sbSara.from("rounds").select("frozen_raw");
ok(!!fr.error, "Coluna frozen_raw inacessível pelo cliente");
const esc = await sbSara.from("members").update({ role: "admin" }).eq("id", saraId);
ok(sql(`select role from members where id='${saraId}'`) === "member", `Sara não consegue se promover a admin (${esc.error ? "erro" : "sem efeito"})`);
const adm = await sbSara.rpc("admin_reveal_round", { p_round: roundId });
ok(!!adm.error, "Sara não consegue revelar a rodada");
const anon = createClient(SB_URL, SB_KEY, { auth: { persistSession: false } });
const an = await anon.from("members").select("id");
ok((an.data ?? []).length === 0, "Visitante sem login não lê nada");
const su = await anon.auth.signUp({ email: "intrusa@teste.local", password: "senha-intrusa-1" });
ok(!!su.error, "Cadastro público desativado");

// ---------- 7. tela antes da revelação ----------
await pages.sara.goto(`${BASE}/resultados`);
await shot(pages.sara, "08-resultados-antes");
ok(!(await pages.sara.getByText(/IT'S A MATCH/i).isVisible().catch(() => false)), "Sem resultado antes da revelação");

// ---------- 8. revelação + tempo real ----------
console.log("\n7. Revelação");
await pages.sara.goto(`${BASE}/`);
await sleep(2500);
hay.once("dialog", (d) => d.accept());
await hay.goto(`${BASE}/admin?aba=rodadas`);
await shot(hay, "09-admin-rodadas");
await hay.getByRole("button", { name: /Liberar|Revelar/ }).first().click();
await hay.getByText(/Resultados liberados/).waitFor({ timeout: 15000 });
ok(true, "Hay liberou os resultados");
const toast = await pages.sara.getByText(/resultado|revela|liberad/i).first().waitFor({ timeout: 12000 }).then(() => true).catch(() => false);
ok(toast, "Sara recebeu o aviso em tempo real");
await shot(pages.sara, "10-toast-tempo-real");

const sara = pages.sara;
await sara.goto(`${BASE}/resultados`);
await sleep(600);
await shot(sara, "11-reveal-intro");
const startBtn = sara.getByRole("button", { name: /revelar|ver meu match|abrir/i }).first();
if (await startBtn.isVisible().catch(() => false)) await startBtn.click();
await sleep(2500); await shot(sara, "12-reveal-meio");
const closeBtn = sara.getByRole("dialog", { name: /Revelação/ }).getByRole("button", { name: /^fechar$/ });
const matchVisible = await closeBtn.waitFor({ timeout: 30000 }).then(() => true).catch(() => false);
ok(matchVisible, "Sequência de revelação chega no IT'S A MATCH");
await sleep(1200); await sara.screenshot({ path: `${SHOTS}13-reveal-match.png` });
if (matchVisible) await closeBtn.click();
await sleep(900);
await shot(sara, "14-resultados");
const dl = sara.waitForEvent("download", { timeout: 20000 }).catch(() => null);
await sara.getByRole("button", { name: /Baixar imagem/ }).first().click();
const file = await dl;
ok(!!file, `Imagem para compartilhar gerada (${file ? file.suggestedFilename() : "nada"})`);
ok(await sara.getByText(/provisório/i).first().isVisible().catch(() => false), "Parciais da Maddy aparecem como provisórias");

// gabarito liberado depois da revelação
const raw2 = await sbSara.rpc("get_round_raw", { p_round: roundId });
ok(!raw2.error && raw2.data, "Depois da revelação o servidor libera os dados da rodada");
await sara.goto(`${BASE}/quiz/hay?revisar=1`);
await shot(sara, "15-revisar-gabarito");
ok(await sara.getByText(/Você acertou \d+ de \d+/).first().isVisible().catch(() => false), "Revisão mostra o gabarito depois da revelação");

// ---------- 9. todas as páginas ----------
console.log("\n8. Todas as páginas");
const ROUTES = ["/", "/perfil", "/meu-quiz", "/meu-quiz?aba=respostas", "/meu-quiz?aba=versoes", "/quiz", "/compatibilidade", "/previsoes", "/resultados", "/ranking", "/universo", "/awards", "/mural", "/notificacoes", "/configuracoes", "/amiga/hay"];
for (const r of ROUTES) {
  const res = await sara.goto(`${BASE}${r}`);
  await sleep(900);
  const bad = await sara.getByText(/Algo deu errado|Application error|This page could not be found/i).first().isVisible().catch(() => false);
  ok(res && res.status() < 400 && !bad, `sara ${r} (${res?.status()})`);
  await shot(sara, `20-sara${r.replace(/[/?=]/g, "_") || "_home"}`);
}
for (const aba of ["geral", "rodadas", "integrantes", "compat", "sugestoes", "banco", "config"]) {
  const res = await hay.goto(`${BASE}/admin?aba=${aba}`);
  await sleep(900);
  const bad = await hay.getByText(/Algo deu errado|Application error/i).first().isVisible().catch(() => false);
  ok(res && res.status() < 400 && !bad, `hay /admin?aba=${aba}`);
  await shot(hay, `30-admin-${aba}`);
}
const forbidden = await sara.goto(`${BASE}/admin`);
await sleep(600);
ok(!(await sara.getByText(/Rodadas|Integrantes/).first().isVisible().catch(() => false)) || sara.url().includes("/admin") === false, "Sara não acessa o painel admin");

// ---------- 10. mural e notificações ----------
console.log("\n9. Mural, perfil e notificações");
await sara.goto(`${BASE}/mural`);
const ta = sara.locator("textarea").first();
if (await ta.isVisible().catch(() => false)) {
  await ta.fill("Aquela viagem pra praia ♡");
  await sara.getByRole("button", { name: /Colar no mural|Publicar|Postar|Salvar/ }).first().click();
  await sleep(1500);
  ok(sql("select count(*) from memories") !== "0", "Sara colou uma memória no mural");
  await shot(sara, "40-mural");
} else ok(false, "Formulário do mural visível");
await hay.goto(`${BASE}/notificacoes`);
await sleep(800);
ok(await hay.locator("li").count() > 0, "Hay tem notificações reais");
await shot(hay, "41-notificacoes");

await sara.goto(`${BASE}/perfil`);
await sara.getByLabel("Outro emoji").fill("🦄");
await sara.getByRole("button", { name: "Lilás", exact: false }).first().click().catch(() => {});
await sara.fill("#nick", "Sá");
// foto: gera um PNG no próprio navegador e envia pelo input
const png = await sara.evaluate(async () => { const c = document.createElement("canvas"); c.width = c.height = 400; const x = c.getContext("2d"); x.fillStyle = "#EB76AD"; x.fillRect(0, 0, 400, 400); x.fillStyle = "#fff"; x.font = "200px sans-serif"; x.fillText("S", 130, 270); return c.toDataURL("image/png").split(",")[1]; });
await sara.locator("#avatar").setInputFiles({ name: "sara.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
await sara.getByText(/Trocar foto/).waitFor({ timeout: 20000 }).catch(() => {});
await sara.getByRole("button", { name: /Salvar perfil/ }).click();
await sleep(2000);
const prof = sql("select emoji||'|'||coalesce(nickname,'')||'|'||coalesce(avatar_path,'') from members where slug='sara'");
ok(prof.startsWith("🦄|Sá|"), `Sara editou emoji e apelido (${prof.split("|").slice(0, 2).join(" ")})`);
ok(prof.split("|")[2].length > 0, "Foto de perfil enviada para o Storage");
await shot(sara, "42-perfil-editado");
const img = await sara.request.get(`${BASE}/media/${prof.split("|")[2]}`);
ok(img.status() === 200 && (img.headers()["content-type"] ?? "").startsWith("image/"), "Foto servida pelo proxy privado /media");
const anonImg = await (await browser.newContext()).request.get(`${BASE}/media/${prof.split("|")[2]}`, { maxRedirects: 0 });
ok(anonImg.status() !== 200, `Foto não abre sem login (${anonImg.status()})`);

// troca de senha
await sara.goto(`${BASE}/configuracoes`);
await sara.fill("#npw", "senha-nova-sara-1");
await sara.fill("#npw2", "senha-nova-sara-1");
await sara.getByRole("button", { name: "Alterar senha" }).click();
await sleep(1500);
const sbNew = createClient(SB_URL, SB_KEY, { auth: { persistSession: false } });
const li2 = await sbNew.auth.signInWithPassword({ email: EMAIL("sara"), password: "senha-nova-sara-1" });
ok(!li2.error, "Sara trocou a senha e consegue entrar com a nova");
await shot(sara, "43-configuracoes");

// link de nova senha gerado pela Hay
await hay.goto(`${BASE}/admin?aba=integrantes`);
const bcard = hay.locator("section.paper").filter({ has: hay.getByLabel("Nome de exibição de Bre") });
await bcard.getByRole("button", { name: /Link de nova senha/ }).click();
const rec = (await bcard.locator("p.font-mono").textContent({ timeout: 15000 })).trim();
ok(/\/auth\/confirm\?token_hash=/.test(rec), "Hay gerou link de nova senha para a Bre");
const bre = pages.bre;
await bre.context().clearCookies();
await bre.goto(rec.replace(/^https?:\/\/[^/]+/, BASE));
await bre.waitForURL(/redefinir-senha/, { timeout: 15000 });
const pwInputs = bre.locator("input[type=password]");
await pwInputs.nth(0).fill("bre-senha-nova-9"); await pwInputs.nth(1).fill("bre-senha-nova-9");
await bre.getByRole("button").filter({ hasText: /senha|Salvar/i }).first().click();
await sleep(2500);
const li3 = await sbNew.auth.signInWithPassword({ email: EMAIL("bre"), password: "bre-senha-nova-9" });
ok(!li3.error, "Bre redefiniu a senha pelo link da Hay");

// sair
await sara.goto(`${BASE}/configuracoes`);
await sara.locator('form[action="/auth/sair"] button').click();
await sara.waitForURL(/\/entrar/, { timeout: 15000 });
await sara.goto(`${BASE}/resultados`);
ok(sara.url().includes("/entrar"), "Depois de sair, páginas pedem login");

console.log(`\n${passes} ok · ${fails} falhas`);
if (errors.length) { console.log("\nErros do navegador:"); for (const e of [...new Set(errors)].slice(0, 40)) console.log(" ", e); }
await browser.close();
process.exit(fails ? 1 : 0);
