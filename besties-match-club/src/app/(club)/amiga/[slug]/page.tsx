import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getClub, getProgress } from "@/lib/club";
import { ACHIEVEMENTS } from "@/lib/catalog";
import { PolaroidProfile } from "@/components/avatar";
import { Bracelet, Heart } from "@/components/deco";
import { Card, PageTitle } from "@/components/ui";
import { isReleased } from "@/lib/types";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return { title: slug.charAt(0).toUpperCase() + slug.slice(1) };
}

export default async function FriendPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { me, members, supabase, active } = await getClub();
  if (slug === me.slug) redirect("/perfil");
  const f = members.find((m) => m.slug === slug);
  if (!f) notFound();
  const progress = active ? await getProgress(active.id) : null;
  const { data: ach } = await supabase.from("achievements").select("code, unlocked_at").eq("member_id", f.id).order("unlocked_at");
  const fp = progress?.members.find((x) => x.member_id === f.id);
  const mine = progress?.pairs.find((p) => p.guesser_id === me.id && p.target_id === f.id);
  const hers = progress?.pairs.find((p) => p.guesser_id === f.id && p.target_id === me.id);
  const newVersion = mine && fp?.quiz_version && mine.version < fp.quiz_version;

  const released = active ? isReleased(active) : false;
  let cta: { label: string; sub: string; href?: string } = { label: "Responder o quiz dela", sub: "" };
  if (!fp?.quiz_version) cta = { label: "", sub: `${f.display_name} ainda está montando o quiz secreto.` };
  else if (!mine) cta = { label: "Responder o quiz dela", sub: `${fp.quiz_questions} perguntas te esperando.` };
  else if (mine.status === "in_progress") cta = { label: "Continuar de onde parei", sub: `Você está em ${mine.answered}/${mine.total}.` };
  else if (newVersion) cta = { label: "Responder a nova versão", sub: `Ela publicou a v${fp.quiz_version}!` };
  else if (released) cta = { label: "Ver gabarito e meus acertos", sub: "Os resultados já saíram. Vem ver o que você acertou ♡", href: `/quiz/${f.slug}?revisar=1` };
  else cta = { label: "Ver meu envio", sub: "Você já respondeu. O resultado sai na revelação ♡" };

  return (
    <>
      <PageTitle kicker="bestie profile" title={f.nickname || f.display_name} back="/" />
      <div className="grid gap-6 lg:grid-cols-[auto_1fr]">
        <div className="flex flex-col items-center gap-4">
          <PolaroidProfile m={f} size={210} tilt={-3} />
          <Bracelet word={f.display_name} />
        </div>
        <div className="space-y-5">
          <Card tape={`color-mix(in srgb, ${f.color} 55%, transparent)`} className="paper-lined">
            <p className="kicker">sobre a {f.display_name}</p>
            <p className="font-hand mt-2 text-[1.7rem] leading-tight text-ink">{f.bio || "Ainda sem bio… mistério total ✨"}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="chip" style={{ background: `color-mix(in srgb, ${f.color} 25%, #fff)`, color: "#3B2440" }}>{f.emoji} {f.display_name}</span>
              {f.role === "admin" && <span className="chip chip-lilac">👑 administradora</span>}
              {f.joined_at ? <span className="chip chip-cream">no clube desde {new Date(f.joined_at).toLocaleDateString("pt-BR", { month: "short", year: "numeric" })}</span>
                : <span className="chip chip-cream">convite ainda não aceito</span>}
            </div>
          </Card>

          <Card>
            <h2 className="font-display text-2xl">O quiz da {f.display_name}</h2>
            {active ? (
              <>
                <p className="mt-1 text-sm text-ink-soft">
                  {fp?.quiz_version ? `Publicado na versão ${fp.quiz_version} · ${fp.quiz_questions} perguntas` : "Ainda não publicado"} · Rodada {active.number}
                </p>
                <p className="mt-3 text-[15px]">{cta.sub}</p>
                {cta.label && <Link href={cta.href ?? `/quiz/${f.slug}`} className="btn btn-primary mt-3 w-full sm:w-auto">{cta.label} <Heart size={18} color="#fff" /></Link>}
                <p className="mt-4 rounded-2xl bg-blush/50 px-4 py-3 text-sm">
                  {hers ? (hers.status === "completed" ? `💌 ${f.display_name} já respondeu ao seu quiz.` : `✍️ ${f.display_name} está respondendo ao seu quiz (${hers.answered}/${hers.total}).`)
                    : `⏳ ${f.display_name} ainda não começou o seu quiz.`}
                </p>
              </>
            ) : <p className="mt-2 text-sm text-ink-soft">Nenhuma rodada aberta agora.</p>}
          </Card>

          <Card>
            <h2 className="font-display text-2xl">Conquistas</h2>
            {ach?.length ? (
              <ul className="mt-3 flex flex-wrap gap-2">
                {ach.map((a) => {
                  const meta = ACHIEVEMENTS[a.code];
                  return meta ? <li key={a.code} className="chip chip-cream !py-1.5 !text-[13px]" title={meta.desc}>{meta.emoji} {meta.title}</li> : null;
                })}
              </ul>
            ) : <p className="mt-2 text-sm text-ink-soft">Nenhuma conquista ainda.</p>}
          </Card>
        </div>
      </div>
    </>
  );
}
