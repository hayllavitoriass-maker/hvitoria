"use client";
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="grid min-h-[60dvh] place-items-center text-center">
      <div className="paper max-w-sm p-8">
        <p className="text-5xl">🙈</p>
        <h1 className="font-display mt-3 text-2xl text-cherry">Ops, a página tropeçou</h1>
        <p className="mt-2 text-sm text-ink-soft">{/permission|42501|restrito/i.test(error.message) ? "Você não tem acesso a isso." : "Tente de novo em instantes. Se continuar, avise a Hay."}</p>
        <button className="btn btn-primary mt-5" onClick={reset}>Tentar de novo</button>
      </div>
    </div>
  );
}
