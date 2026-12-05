import { mediaUrl } from "@/lib/types";
import { Heart } from "@/components/deco";
import type { MemberVM } from "./vm";

function Photo({ m, size }: { m: MemberVM; size: number }) {
  const url = mediaUrl(m.avatar_path);
  return (
    <div className="relative overflow-hidden rounded-[3px]" style={{ width: size, height: size * 1.1, background: `color-mix(in srgb, ${m.color} 30%, #fff)` }}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={`Foto de ${m.display_name}`} className="h-full w-full object-cover" crossOrigin="anonymous" />
      ) : (
        <div className="grid h-full w-full place-items-center" aria-hidden><span style={{ fontSize: size * 0.45 }}>{m.emoji}</span></div>
      )}
    </div>
  );
}

/** Uma única polaroid com as duas amigas lado a lado. */
export function DuoPolaroid({ a, b, size = 120, tilt = -2, caption }: { a: MemberVM; b: MemberVM; size?: number; tilt?: number; caption?: string }) {
  return (
    <div className="polaroid relative inline-block" style={{ rotate: `${tilt}deg`, paddingBottom: size * 0.32 }}>
      <span className="tape" style={{ ["--tape" as string]: `color-mix(in srgb, ${b.color} 55%, transparent)` }} />
      <div className="flex gap-1.5">
        <Photo m={a} size={size} />
        <Photo m={b} size={size} />
      </div>
      <Heart size={size * 0.34} color="#D43C60" className="absolute left-1/2 -translate-x-1/2" style={{ top: size * 0.92 }} />
      <p className="font-hand absolute inset-x-0 text-center leading-none text-ink" style={{ bottom: size * 0.05, fontSize: size * 0.22 }}>
        {caption ?? `${a.display_name} + ${b.display_name}`}
      </p>
    </div>
  );
}
