import type { ReactNode } from "react"
import type { VehicleKind } from "@/data/mission"

/**
 * Selbst gezeichnete Seitenansichten der Einsatzmittel, Fahrtrichtung rechts. Stil wie in der Fahrzeugübersicht der Bergwacht:
 * weißer Lack, graue Scheiben, blaues Band mit Bergsilhouette, Blaulicht. Vorbilder: VW T6 und Pinzgauer der Bergwacht Ramsau,
 * kompakter Geländewagen (früher Suzuki Jimny) als Kommandofahrzeug; der zweite Geländewagen, Drohne und Anhänger sind allgemein gehalten.
 */
export function VehicleIllustration({ kind }: { kind: VehicleKind }) {
  return (
    <svg viewBox="0 0 120 64" className="h-8 w-[60px] shrink-0" aria-hidden="true">
      {DRAWINGS[kind]}
    </svg>
  )
}

const BODY = { fill: "#f6f7f8", stroke: "#8d9399", strokeWidth: 1, strokeLinejoin: "round" } as const
const GLASS = "#a9b0b5"
const DARK = "#43474c"
const BLUE = "#1f86c4"
const LIGHT = "#1d6fe0"
const RED = "#d5232f"

const Wheel = ({ x, y = 51, r = 9 }: { x: number; y?: number; r?: number }) => (
  <g>
    <circle cx={x} cy={y} r={r} fill="#26282b" stroke="#8d9399" strokeWidth={0.8} />
    <circle cx={x} cy={y} r={r * 0.52} fill="#dfe2e4" />
    <circle cx={x} cy={y} r={r * 0.16} fill="#7d8388" />
  </g>
)

/** Blaues Band, Oberkante als Bergsilhouette */
function Band({ from, to, y, h = 3.2 }: { from: number; to: number; y: number; h?: number }) {
  const n = Math.round((to - from) / 5)
  const step = (to - from) / n
  const top = Array.from({ length: n }, (_, i) => `L${from + (i + 0.5) * step} ${y - (i % 3 === 1 ? 2.4 : 1.3)} L${from + (i + 1) * step} ${y}`).join(" ")
  return <path d={`M${from} ${y + h} V${y} ${top} V${y + h} Z`} fill={BLUE} />
}

/** Emblem auf der Tür */
const Emblem = ({ x, y }: { x: number; y: number }) => (
  <g>
    <rect x={x} y={y} width={5} height={7} rx={0.6} fill="#ffffff" stroke={BLUE} strokeWidth={0.8} />
    <rect x={x + 1.2} y={y + 2.6} width={2.6} height={2.6} fill={RED} />
  </g>
)

const Beacon = ({ x, y, w = 4 }: { x: number; y: number; w?: number }) => <rect x={x} y={y} width={w} height={4} rx={1.2} fill={LIGHT} />

const DRAWINGS: Record<VehicleKind, ReactNode> = {
  // VW T6
  bus: (
    <>
      <path d="M26 13 V4 M58 13 V6" stroke="#8d9399" strokeWidth={0.8} />
      <path d="M12 13 H70" stroke={DARK} strokeWidth={2} />
      <Beacon x={70} y={9.5} w={8} />
      <path d="M7 49 V22 Q7 14 14 14 H74 Q81 14 86 20 L96 32 L108 35 Q114 37 114 43 V49 Z" {...BODY} />
      <path d="M12 18 H29 V30 H11 V20 Q11 18 12 18 Z M31 18 H52 V30 H31 Z M55 18 H73 Q78 18 82 22.5 L89 31 H55 Z" fill={GLASS} stroke={DARK} strokeWidth={0.8} />
      <path d="M53.5 16 V46 M30 32 V46" stroke="#c3c8cc" strokeWidth={0.8} />
      <Band from={7.5} to={96} y={36} />
      <rect x={7} y={33} width={3.4} height={7} fill={RED} />
      <Emblem x={66} y={39} />
      <path d="M107 36 L113 39 V42 H106 Z" fill="#e9eef2" stroke="#8d9399" strokeWidth={0.6} />
      <path d="M7 46 H114 V50 Q114 52 112 52 H9 Q7 52 7 50 Z" fill={DARK} />
      <Wheel x={28} />
      <Wheel x={94} />
    </>
  ),
  // Steyr-Puch Pinzgauer: kastenförmig, viel Bodenfreiheit, Dachgepäckträger, zwei Blaulichter
  pinzgauer: (
    <>
      <path d="M78 9 V1" stroke="#8d9399" strokeWidth={0.8} />
      <path d="M10 9 V5 H72 V9 M20 5 V9 M33 5 V9 M46 5 V9 M59 5 V9" fill="none" stroke="#9a7b4f" strokeWidth={1.4} />
      <Beacon x={77} y={5} />
      <Beacon x={84} y={5} />
      <path d="M8 43 V10 H88 L93 25 L111 27 V43 Z" {...BODY} />
      <path d="M13 14 H30 V24 H13 Z M34 14 H51 V24 H34 Z M57 14 H69 V24 H57 Z M72 14 H85 L88.5 24 H72 Z" fill={GLASS} stroke={DARK} strokeWidth={0.8} />
      <path d="M54.5 12 V42 M70.5 12 V42" stroke="#c3c8cc" strokeWidth={0.8} />
      <Band from={8.5} to={92} y={30} />
      <rect x={8} y={27} width={3.4} height={7} fill={RED} />
      <Emblem x={60} y={34} />
      <circle cx={107} cy={33} r={2.6} fill="#fff4c9" stroke={DARK} strokeWidth={0.7} />
      <path d="M97 30 V37 M99.5 30 V37 M102 30 V37" stroke={DARK} strokeWidth={0.9} />
      <path d="M8 43 H112 V46 H8 Z" fill={DARK} />
      <Wheel x={30} r={10} y={50} />
      <Wheel x={90} r={10} y={50} />
    </>
  ),
  // Geländewagen mit Allrad, langer Radstand
  gelaende: (
    <>
      <path d="M22 14 V5" stroke="#8d9399" strokeWidth={0.8} />
      <path d="M18 14 H62" stroke={DARK} strokeWidth={2} />
      <Beacon x={58} y={10} w={8} />
      <rect x={5} y={25} width={4.5} height={15} rx={2} fill="#26282b" />
      <path d="M10 46 V22 L14 15 H67 L78 28 H104 Q111 29 111 36 V46 Z" {...BODY} />
      <path d="M16 18 H31 V28 H13 V23 Z M34 18 H48 V28 H34 Z M51 18 H65 L73.5 28 H51 Z" fill={GLASS} stroke={DARK} strokeWidth={0.8} />
      <path d="M49.5 16 V44 M32.5 28 V44" stroke="#c3c8cc" strokeWidth={0.8} />
      <Band from={10.5} to={104} y={34} />
      <rect x={10} y={31} width={3.4} height={7} fill={RED} />
      <Emblem x={58} y={36.5} />
      <path d="M105 31 H110 V35 H105 Z" fill="#fff4c9" stroke="#8d9399" strokeWidth={0.6} />
      <path d="M9 44 H112 V49 H9 Z" fill={DARK} />
      <Wheel x={28} r={10} />
      <Wheel x={92} r={10} />
    </>
  ),
  // Kompakter Geländewagen, zwei Türen
  kommando: (
    <>
      <path d="M34 19 V9" stroke="#8d9399" strokeWidth={0.8} />
      <Beacon x={52} y={15} w={8} />
      <rect x={18} y={29} width={4} height={13} rx={2} fill="#26282b" />
      <path d="M22 48 V27 L25 19 H64 L72 31 H92 Q98 32 98 38 V48 Z" {...BODY} />
      <path d="M28 22 H43 V31 H25 V28 Z M46 22 H62 L68 31 H46 Z" fill={GLASS} stroke={DARK} strokeWidth={0.8} />
      <path d="M44.5 20 V46 M69 32 V46" stroke="#c3c8cc" strokeWidth={0.8} />
      <Band from={22.5} to={92} y={36.5} />
      <rect x={22} y={33.5} width={3.2} height={6.5} fill={RED} />
      <Emblem x={55} y={39} />
      <circle cx={94} cy={36.5} r={2.3} fill="#fff4c9" stroke={DARK} strokeWidth={0.7} />
      <path d="M21 46 H99 V50 H21 Z" fill={DARK} />
      <Wheel x={37} />
      <Wheel x={83} />
    </>
  ),
  drohne: (
    <>
      <path d="M30 26 L52 31 M90 26 L68 31" stroke="#8d9399" strokeWidth={3.4} strokeLinecap="round" />
      <path d="M46 40 L40 54 M74 40 L80 54 M34 54 H46 M74 54 H86" stroke="#8d9399" strokeWidth={2} strokeLinecap="round" />
      <path d="M30 26 V18 M90 26 V18" stroke={DARK} strokeWidth={4} strokeLinecap="round" />
      <path d="M12 16 H48 M72 16 H108" stroke="#c3c8cc" strokeWidth={2.2} strokeLinecap="round" />
      <rect x={45} y={25} width={30} height={15} rx={6} {...BODY} />
      <Band from={47} to={73} y={33} h={2.6} />
      <circle cx={60} cy={44} r={5} fill={DARK} stroke="#8d9399" strokeWidth={0.8} />
      <circle cx={60} cy={44} r={2} fill="#7fb8dd" />
      <circle cx={30} cy={27} r={1.6} fill={RED} />
      <circle cx={90} cy={27} r={1.6} fill="#23a94a" />
    </>
  ),
  // Einachsiger Kerosin-Anhänger, Deichsel rechts
  anhaenger: (
    <>
      <path d="M84 47 L108 47 L112 43" fill="none" stroke="#8d9399" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M99 47 V55" stroke="#8d9399" strokeWidth={2} />
      <circle cx={99} cy={57} r={2.6} fill="#26282b" stroke="#8d9399" strokeWidth={0.7} />
      <rect x={46} y={13} width={12} height={5} rx={1.5} fill="#8d9399" />
      <rect x={14} y={17} width={74} height={27} rx={11} {...BODY} />
      <path d="M30 17.5 V43.5 M72 17.5 V43.5" stroke="#c3c8cc" strokeWidth={0.9} />
      <Band from={14.8} to={87.2} y={31} />
      <path d="M51 21 L56 26 L51 31 L46 26 Z" fill="#f08a1c" stroke="#ffffff" strokeWidth={0.8} />
      <rect x={12} y={44} width={78} height={5} rx={1} fill={DARK} />
      <rect x={12} y={40} width={3} height={6} fill={RED} />
      <Wheel x={50} />
    </>
  ),
}
