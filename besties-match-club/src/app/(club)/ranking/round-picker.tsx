import Link from "next/link";
import type { Round } from "@/lib/types";

/** Seletor de rodadas já liberadas (?rodada=N). */
export function RoundPicker({ rounds, current, base }: { rounds: Pick<Round, "id" | "number" | "title" | "status" | "archived">[]; current?: string; base: string }) {
  if (rounds.length <= 1) return null;
  return (
    <nav aria-label="Escolher rodada" className="-mx-4 mb-5 overflow-x-auto px-4 scrollbar-none">
      <div className="flex w-max gap-2">
        {rounds.map((r) => {
          const on = r.id === current;
          return (
            <Link key={r.id} href={`${base}?rodada=${r.number}`} aria-current={on ? "page" : undefined}
              className={`chip min-h-[40px] px-4 text-sm transition ${on ? "!bg-cherry !text-white" : "chip-cream hover:border-bubblegum"}`}>
              Rodada {r.number}{r.status === "closed" ? " · encerrada" : ""}{r.archived ? " · arquivo" : ""}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
