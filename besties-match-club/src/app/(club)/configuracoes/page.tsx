import { getClub } from "@/lib/club";
import { normalizeWeights } from "@/lib/scoring";
import { Card, PageTitle } from "@/components/ui";
import { InstallHelp, PasswordForm, PrefToggles } from "./settings-client";

export const metadata = { title: "Configurações" };

export default async function SettingsPage() {
  const { active, user, group } = await getClub();
  const w = normalizeWeights(active?.weights ?? group.settings.default_weights);
  const r = (n: number) => Math.round(n);
  return (
    <>
      <PageTitle kicker="settings" title="Configurações" />
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-5">
          <Card tape>
            <h2 className="font-display text-2xl">Sons, música e animações</h2>
            <PrefToggles />
          </Card>
          <Card>
            <h2 className="font-display text-2xl">Instalar como app</h2>
            <InstallHelp />
          </Card>
        </div>
        <div className="space-y-5">
          <Card tape="rgba(249,212,229,.85)">
            <h2 className="font-display text-2xl">Senha</h2>
            <p className="mt-1 text-sm text-ink-soft">Conectada como <b>{user.email}</b></p>
            <PasswordForm />
          </Card>
          <Card className="paper-lined">
            <h2 className="font-display text-2xl">Como o match é calculado</h2>
            <p className="mt-2 text-[15px] leading-relaxed">
              Seu match com cada amiga combina três notas de 0 a 100, sempre a partir das respostas reais:
            </p>
            <ul className="mt-3 space-y-2 text-[15px]">
              <li>💞 <b>Afinidade ({r(w.affinity)}%)</b>: o quanto vocês responderam igual no teste de compatibilidade.</li>
              <li>🔎 <b>Quanto você a conhece ({r(w.knows_them)}%)</b>: seus acertos no quiz dela.</li>
              <li>🪞 <b>Quanto ela te conhece ({r(w.knows_me)}%)</b>: os acertos dela no seu quiz.</li>
            </ul>
            <p className="mt-3 text-sm text-ink-soft">
              Perguntas sem resposta não contam como erro e quizzes de tamanhos diferentes viram percentual. O resultado só vira definitivo quando as duas concluem tudo.
              {active ? ` Pesos da Rodada ${active.number}.` : ""} É uma brincadeira baseada nas respostas, não uma medida do valor de uma amizade ♡
            </p>
          </Card>
          <form action="/auth/sair" method="post">
            <button className="btn btn-soft w-full">Sair da conta</button>
          </form>
        </div>
      </div>
    </>
  );
}
