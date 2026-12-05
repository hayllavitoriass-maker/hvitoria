import Link from "next/link";
import type { CSSProperties } from "react";
import { mediaUrl } from "@/lib/types";
import { Heart } from "./deco";

export interface AvatarMember {
  id?: string; slug?: string; display_name: string; emoji: string; color: string; avatar_path: string | null; nickname?: string | null;
}

export function Avatar({ m, size = 48, ring = true, className = "", style }: { m: AvatarMember; size?: number; ring?: boolean; className?: string; style?: CSSProperties }) {
  const url = mediaUrl(m.avatar_path);
  return (
    <span
      className={`relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full bg-white ${className}`}
      style={{ width: size, height: size, boxShadow: ring ? `0 0 0 3px #fff, 0 0 0 ${size > 60 ? 6 : 5}px ${m.color}` : undefined, ...style }}
      title={m.display_name}
    >
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={`Foto de ${m.display_name}`} className="h-full w-full object-cover" loading="lazy" decoding="async" />
      ) : (
        <span className="grid h-full w-full place-items-center" style={{ background: `color-mix(in srgb, ${m.color} 30%, #fff)`, fontSize: size * 0.48 }} aria-hidden>
          {m.emoji}
        </span>
      )}
    </span>
  );
}

/** Foto da integrante em moldura Polaroid, com fita adesiva e emoji-adesivo. */
export function PolaroidProfile({ m, href, tilt = 0, caption, size = 150, tape, children }: {
  m: AvatarMember; href?: string; tilt?: number; caption?: string; size?: number; tape?: string; children?: React.ReactNode;
}) {
  const url = mediaUrl(m.avatar_path);
  const inner = (
    <div className="polaroid relative transition-transform duration-300 hover:-translate-y-1 hover:rotate-0" style={{ rotate: `${tilt}deg`, width: size + 20 }}>
      <span className="tape" style={{ ["--tape" as string]: tape ?? `color-mix(in srgb, ${m.color} 55%, transparent)` }} />
      <div className="relative overflow-hidden rounded-[3px]" style={{ width: size, height: size, background: `color-mix(in srgb, ${m.color} 28%, #fff)` }}>
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={`Foto de ${m.display_name}`} className="h-full w-full object-cover" loading="lazy" decoding="async" />
        ) : (
          <div className="grid h-full w-full place-items-center" aria-hidden>
            <span style={{ fontSize: size * 0.42 }}>{m.emoji}</span>
            <Heart size={size * 0.16} color={m.color} className="absolute bottom-3 right-3 opacity-70" />
          </div>
        )}
      </div>
      <span className="sticker absolute -right-3 -top-3 grid h-11 w-11 place-items-center text-xl" aria-hidden>{m.emoji}</span>
      <p className="font-hand mt-1 text-center text-[1.65rem] leading-none" style={{ color: "#3B2440" }}>{caption ?? m.display_name}</p>
      {children}
    </div>
  );
  return href ? <Link href={href} className="inline-block rounded-md focus-visible:outline-offset-8">{inner}</Link> : inner;
}

export function AvatarStack({ list, size = 28 }: { list: AvatarMember[]; size?: number }) {
  return (
    <span className="inline-flex items-center">
      {list.map((m, i) => <Avatar key={m.id ?? i} m={m} size={size} className={i ? "-ml-2" : ""} />)}
    </span>
  );
}
