// Ícones personalizados, traço "desenhado à mão".
import type { SVGProps } from "react";

const base = { width: 26, height: 26, viewBox: "0 0 32 32", fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
type I = SVGProps<SVGSVGElement> & { active?: boolean };
const fillOf = (a?: boolean) => (a ? "currentColor" : "none");

export const IconHome = ({ active, ...p }: I) => (
  <svg {...base} {...p} aria-hidden><path d="M5 15.5L16 6l11 9.5" /><path d="M8 13.5V26h16V13.5" />
    <path d="M16 23.2s-3.6-2.2-3.6-4.6c0-1.6 1.9-2.6 3.6-.9 1.7-1.7 3.6-.7 3.6.9 0 2.4-3.6 4.6-3.6 4.6z" fill={fillOf(active)} /></svg>
);
export const IconEnvelope = ({ active, ...p }: I) => (
  <svg {...base} {...p} aria-hidden><rect x="4.5" y="8" width="23" height="16.5" rx="3" fill={active ? "currentColor" : "none"} fillOpacity={active ? .15 : 0} />
    <path d="M5.5 9.5l10.5 8 10.5-8" /><path d="M16 22.5s-2.3-1.4-2.3-2.9c0-1 1.2-1.6 2.3-.6 1.1-1 2.3-.4 2.3.6 0 1.5-2.3 2.9-2.3 2.9z" fill="currentColor" stroke="none" /></svg>
);
export const IconHearts = ({ active, ...p }: I) => (
  <svg {...base} {...p} aria-hidden>
    <path d="M12 24s-7-4.3-7-9c0-3 3.6-4.9 7-1.6 3.4-3.3 7-1.4 7 1.6 0 4.7-7 9-7 9z" fill={fillOf(active)} fillOpacity={.25} />
    <path d="M21.5 18.5c3.3-2.4 5.5-4.8 5.5-7.2 0-2.6-3.1-4.2-6-1.4" /></svg>
);
export const IconMatch = ({ active, ...p }: I) => (
  <svg {...base} {...p} aria-hidden><rect x="6" y="4.5" width="17" height="20" rx="2" transform="rotate(-6 14 14)" fill={active ? "currentColor" : "none"} fillOpacity={active ? .15 : 0} />
    <rect x="8.4" y="7" width="12" height="11" rx="1" transform="rotate(-6 14 14)" />
    <path d="M24.5 19l1.2 2.6 2.8.4-2 2 .5 2.8-2.5-1.3-2.5 1.3.5-2.8-2-2 2.8-.4z" fill="currentColor" strokeWidth="1.2" /></svg>
);
export const IconMore = ({ active, ...p }: I) => (
  <svg {...base} {...p} aria-hidden><path d="M16 16c-4-6-10-8-11.5-5S8 19 16 16zM16 16c4-6 10-8 11.5-5S24 19 16 16z" fill={fillOf(active)} fillOpacity={.2} />
    <path d="M16 16l-4 9M16 16l4 9" /><circle cx="16" cy="16" r="1.8" fill="currentColor" /></svg>
);
export const IconBell = (p: I) => (
  <svg {...base} {...p} aria-hidden><path d="M9 22V14a7 7 0 0114 0v8l2 2.5H7z" /><path d="M13.5 27.5a2.6 2.6 0 005 0" /></svg>
);
export const IconSound = ({ active, ...p }: I) => (
  <svg {...base} {...p} aria-hidden><path d="M6 13v6h4.5L17 24.5v-17L10.5 13z" fill={fillOf(active)} fillOpacity={.2} />
    {active ? <><path d="M21 12.5a5 5 0 010 7" /><path d="M24 9.5a9 9 0 010 13" /></> : <path d="M21.5 13l6 6M27.5 13l-6 6" />}</svg>
);
export const IconMusic = ({ active, ...p }: I) => (
  <svg {...base} {...p} aria-hidden><path d="M12 23V8.5l13-3V20" /><circle cx="9" cy="23" r="3" fill={fillOf(active)} /><circle cx="22" cy="20" r="3" fill={fillOf(active)} />
    {!active && <path d="M5 5l22 22" />}</svg>
);
export const IconCheck = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p} aria-hidden><path d="M7 16.5l6 6L25.5 9" /></svg>
);
export const IconArrow = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p} aria-hidden><path d="M6 16h19M18 9l7 7-7 7" /></svg>
);
export const IconBack = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p} aria-hidden><path d="M26 16H7M14 9l-7 7 7 7" /></svg>
);
export const IconPlus = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p} aria-hidden><path d="M16 6v20M6 16h20" /></svg>
);
export const IconTrash = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p} aria-hidden><path d="M6 9h20M12 9V6h8v3M8.5 9l1.3 17h12.4L23.5 9" /></svg>
);
export const IconCopy = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p} aria-hidden><rect x="10" y="10" width="15" height="15" rx="3" /><path d="M7 21V8a1 1 0 011-1h13" /></svg>
);
export const IconUp = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p} aria-hidden><path d="M16 25V8M9 14l7-7 7 7" /></svg>
);
export const IconDown = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p} aria-hidden><path d="M16 7v17M9 18l7 7 7-7" /></svg>
);
export const IconImage = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p} aria-hidden><rect x="5" y="6" width="22" height="20" rx="3" /><circle cx="12" cy="12.5" r="2.3" /><path d="M5.5 23l7-7 5 5 3-3 6 6" /></svg>
);
export const IconEye = ({ active, ...p }: I) => (
  <svg {...base} {...p} aria-hidden><path d="M3.5 16S8 8.5 16 8.5 28.5 16 28.5 16 24 23.5 16 23.5 3.5 16 3.5 16z" /><circle cx="16" cy="16" r="3.5" fill={fillOf(active)} />
    {!active && <path d="M6 26L26 6" />}</svg>
);
export const IconDownload = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p} aria-hidden><path d="M16 5v15M9.5 14l6.5 6.5 6.5-6.5M6 26h20" /></svg>
);
export const IconShare = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p} aria-hidden><path d="M16 4v16M10 9.5l6-6 6 6" /><path d="M9 14H7v13h18V14h-2" /></svg>
);
