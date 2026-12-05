import Link from "next/link";
export default function NotFound() {
  return (
    <main className="grid min-h-[70dvh] place-items-center px-6 text-center">
      <div className="paper max-w-sm p-8">
        <p className="text-5xl">🗝️</p>
        <h1 className="font-display mt-3 text-3xl text-cherry">Página secreta demais</h1>
        <p className="mt-2 text-ink-soft">Essa página não existe (ou ainda não foi escrita no diário).</p>
        <Link href="/" className="btn btn-primary mt-5">Voltar ao início</Link>
      </div>
    </main>
  );
}
