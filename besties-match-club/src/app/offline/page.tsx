export const metadata = { title: "Sem conexão" };
export const dynamic = "force-static";

export default function Offline() {
  return (
    <main className="grid min-h-dvh place-items-center px-6 text-center">
      <div className="paper max-w-sm p-8">
        <p className="text-5xl">📵</p>
        <h1 className="font-display mt-3 text-3xl text-cherry">Sem conexão</h1>
        <p className="mt-2 text-ink-soft">O diário precisa de internet para sincronizar com as meninas. Assim que voltar, é só tocar abaixo.</p>
        <a href="/" className="btn btn-primary mt-5">Tentar de novo</a>
      </div>
    </main>
  );
}
