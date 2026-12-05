import { NextResponse } from "next/server";

/** Redireciona com Location relativo: o navegador continua no mesmo domínio em que está
 *  (evita perder o cookie de sessão quando o servidor enxerga outro host internamente). */
export function redirectTo(path: string, status = 307) {
  return new NextResponse(null, { status, headers: { Location: path } });
}
