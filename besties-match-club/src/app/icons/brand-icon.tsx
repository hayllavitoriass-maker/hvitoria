import { ImageResponse } from "next/og";

export function brandIcon(size: number, padding = 0.14) {
  const inner = Math.round(size * (1 - padding * 2));
  return new ImageResponse(
    (
      <div style={{ width: size, height: size, display: "flex", alignItems: "center", justifyContent: "center",
        background: "linear-gradient(140deg, #F9D4E5 0%, #EB76AD 55%, #A991D4 100%)" }}>
        <svg width={inner} height={inner} viewBox="0 0 32 32">
          <path d="M16.2 27.6c-.4 0-7.9-5.3-10.8-9.6C2.6 13.9 3.7 8.4 8 6.9c3.3-1.1 6.2.8 8 3.6 1.9-3 4.9-4.8 8.2-3.5 4.1 1.6 5 6.8 2.3 10.9-2.8 4.3-9.9 9.7-10.3 9.7z"
            fill="#FFF8F2" stroke="#3B2440" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M9.2 10.6c-1.3.6-2 1.9-1.9 3.3" fill="none" stroke="#EB76AD" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M23 4.5l.8 1.8 1.8.8-1.8.8-.8 1.8-.8-1.8-1.8-.8 1.8-.8z" fill="#FFF8F2" />
        </svg>
      </div>
    ),
    { width: size, height: size },
  );
}
