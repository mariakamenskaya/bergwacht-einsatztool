import { cn } from "@/lib/utils"
import type { WxLevel } from "@/lib/weather"

type Props = {
  /** Richtung, aus der der Wind kommt (Grad, 0 = N); undefined = keine Messung */
  windFrom?: number
  gustFrom?: number
  windLevel?: WxLevel
  gustLevel?: WxLevel
  className?: string
}

const STROKE: Record<string, string> = { wind: "text-wx-warn", storm: "text-wx-danger" }
const RING: Record<string, string> = { wind: "stroke-wx-warn", storm: "stroke-wx-danger" }

const SIZE = 104
const C = SIZE / 2
const R = 46

function point(bearing: number, r: number) {
  const rad = (bearing * Math.PI) / 180
  return [C + r * Math.sin(rad), C - r * Math.cos(rad)] as const
}

/** Pfeil quer durch die Rose: Start auf Luv-Seite, Spitze auf Lee-Seite. */
function Arrow({ from, r, className }: { from: number; r: number; className?: string }) {
  const [x1, y1] = point(from, r)
  const [x2, y2] = point(from + 180, r)
  const to = from + 180
  const [hl1x, hl1y] = point(to + 155, 7)
  const [hl2x, hl2y] = point(to - 155, 7)
  return (
    <g className={className}>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="currentColor" strokeWidth={1.5} />
      <polyline
        points={`${x2 + hl1x - C},${y2 + hl1y - C} ${x2},${y2} ${x2 + hl2x - C},${y2 + hl2y - C}`}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </g>
  )
}

export function WindCompass({ windFrom, gustFrom, windLevel, gustLevel, className }: Props) {
  const worst = windLevel === "storm" || gustLevel === "storm" ? "storm" : windLevel ?? gustLevel ?? null
  return (
    <div className={cn("flex flex-col items-center gap-0.5", className)}>
      <span className="text-[9px] leading-none text-muted-foreground">N</span>
      <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label="Windrose">
        <circle
          cx={C}
          cy={C}
          r={R + 2}
          fill="none"
          strokeWidth={1.5}
          className={(worst && RING[worst]) || "stroke-border"}
        />
        <circle
          cx={C}
          cy={C}
          r={20}
          fill="none"
          strokeWidth={1}
          strokeDasharray="2 3"
          className="stroke-muted-foreground/70"
        />
        {gustFrom != null && (
          <Arrow from={gustFrom} r={R - 4} className={(gustLevel && STROKE[gustLevel]) || "text-muted-foreground"} />
        )}
        {windFrom != null && (
          <Arrow from={windFrom} r={R + 2} className={(windLevel && STROKE[windLevel]) || "text-foreground"} />
        )}
      </svg>
    </div>
  )
}
