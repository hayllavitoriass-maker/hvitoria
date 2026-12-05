import { getClub } from "@/lib/club";
import { Providers } from "@/components/providers";
import { Shell } from "@/components/shell";

export const dynamic = "force-dynamic";

export default async function ClubLayout({ children }: { children: React.ReactNode }) {
  const { me, members, unread, isAdmin, group } = await getClub();
  const f = group.settings.features ?? {};
  const theme = group.settings.theme ?? {};
  return (
    <Providers features={{ music: f.music !== false, sounds: f.sounds !== false }}>
      <style>{`:root{--accent:${safeHex(theme.accent, "#EB76AD")};--paper:${safeHex(theme.paper, "#FFF8F2")}}`}</style>
      <Shell me={me} members={members} unread={unread} isAdmin={isAdmin}
        features={{ predictions: f.predictions !== false, memories: f.memories !== false, universe: f.universe !== false, awards: f.awards !== false }}>
        {children}
      </Shell>
    </Providers>
  );
}

function safeHex(v: string | undefined, fallback: string) {
  return v && /^#[0-9a-f]{6}$/i.test(v) ? v : fallback;
}
