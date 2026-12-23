import { useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { DashboardCard, Eyebrow } from "@/components/dashboard-card"
import { FitHeight } from "@/components/fit-height"
import { WindCompass } from "@/components/wind-compass"
import { ArrowLeftIcon, ArrowRightIcon, CloudIcon, HelicopterIcon } from "@/components/icons"
import { fmtDate, fmtTime, useScenarioClock } from "@/hooks/use-scenario-clock"
import {
  forces,
  qualifications,
  resources,
  resourceTypes,
  weatherPoints,
  type DayEvent,
  type WeatherPoint,
  type Qualification,
} from "@/data/mock"
import { cn } from "@/lib/utils"
import { fmtTemp, tempLevel, windLevel, WX_BG, type WxLevel } from "@/lib/weather"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useTheme } from "next-themes"
import { Watzmann3D } from "@/components/watzmann-3d"

type Props = { onNavigate: (tab: string) => void; events: DayEvent[] }

export function Dashboard({ onNavigate, events }: Props) {
  const [weatherTable, setWeatherTable] = useState(false)
  const { resolvedTheme } = useTheme()
  return (
    <div className="relative min-h-[calc(100dvh-56px)] overflow-hidden lg:h-[calc(100dvh-56px)] bg-[radial-gradient(ellipse_at_50%_60%,#f4f5f7_0%,#dfe2e7_70%)] dark:bg-[radial-gradient(ellipse_at_50%_60%,#1c1d20_0%,#0a0a0a_70%)]">
      <div className="absolute inset-0 max-lg:pointer-events-none max-lg:fixed">
        <Watzmann3D theme={resolvedTheme === "light" ? "light" : "dark"} />
      </div>

      <p className="pointer-events-none absolute right-4 bottom-3 text-[10px] text-muted-foreground/80 max-lg:hidden">
        Luftbild © Bayerische Vermessungsverwaltung (DOP40, CC BY 4.0) · Gelände: AWS Terrain Tiles · Ziehen zum Drehen, Scrollen zum Zoomen
      </p>

      <div className="pointer-events-none relative grid gap-4 p-4 md:max-lg:grid-cols-2 lg:h-full lg:grid-cols-[380px_1fr_284px]">
        <FitHeight className="min-w-0 lg:h-full lg:min-h-0" innerClassName="gap-6 *:shrink-0 short-dash:gap-4">
          <DayEventsCard events={events} />
          <AvailabilityCard onNavigate={onNavigate} />
        </FitHeight>

        <div className="flex items-start justify-center max-lg:order-first md:max-lg:col-span-2">
          {/* Weicht nach links aus, wenn die breite Wetter-Tabelle offen ist.
              Verschiebung = halbe Uhrbreite + 698 px − halbe Viewportbreite
              (698 = Tabelle 618 + Abstände 16 + 16 + Spaltenversatz 48), nie nach rechts. */}
          <div
            className="transition-transform duration-300 ease-out"
            style={
              weatherTable ? { transform: "translateX(min(0px, calc(50vw - 50% - 698px)))" } : undefined
            }
          >
            <ClockPanel />
          </div>
        </div>

        <FitHeight className="min-w-0 lg:h-full lg:min-h-0" innerClassName="gap-4 *:shrink-0" origin="top right">
          <WeatherCard asTable={weatherTable} setAsTable={setWeatherTable} />
          <DashboardCard title="Lawinenrisiko" meta="aktualisiert vor 1 min" contentClassName="-mt-1">
            <p className="text-xs text-muted-foreground">Keine Daten zu Lawinen</p>
          </DashboardCard>
        </FitHeight>
      </div>
    </div>
  )
}

/* ---------------------------------------------------------------- Uhr */

function ClockPanel() {
  const now = useScenarioClock()
  return (
    <div className="pointer-events-auto flex h-fit flex-col items-center gap-3 rounded-[10px] bg-(--glass) px-6 py-6 backdrop-blur-sm">
      <p className="text-6xl leading-[60px] font-bold tabular-nums text-foreground dark:text-primary">
        {fmtTime(now)}
      </p>
      <p className="text-lg leading-7 font-medium text-foreground dark:text-primary">{fmtDate(now)}</p>
    </div>
  )
}

/* ---------------------------------------------------- Tagesereignisse */

function DayEventsCard({ events }: { events: DayEvent[] }) {
  return (
    <DashboardCard
      title="Tagesereignisse"
      meta={`Stand ${events[0].time}`}
      className="gap-4 py-6 short-dash:gap-3 short-dash:py-4 [--card-spacing:--spacing(4)]"
      contentClassName="pr-2"
    >
      <ScrollArea className={cn("pr-4", events.length > 9 && "h-[276px] short-dash:h-[228px]")}>
        <ul className="flex flex-col gap-3 short-dash:gap-1.5">
          {events.map((e) => (
            <li key={e.time + e.text} className="flex items-center gap-3">
              <span className="w-7 shrink-0 text-xs leading-4 text-muted-foreground tabular-nums">
                {e.time}
              </span>
              <span className="truncate text-sm leading-5">{e.text}</span>
            </li>
          ))}
        </ul>
      </ScrollArea>
    </DashboardCard>
  )
}

/* ------------------------------------------------------ Verfügbarkeit */

function AvailabilityCard({ onNavigate }: Pick<Props, "onNavigate">) {
  return (
    <DashboardCard title="Verfügbarkeit" meta="aktualisiert vor 1 min" className="short-dash:gap-3 short-dash:py-4" contentClassName="flex flex-col gap-6 short-dash:gap-3">
      <section className="flex flex-col gap-4 short-dash:gap-2">
        <SectionHead label="Einsatzkräfte" onOpen={() => onNavigate("kraefte")} />
        <StatusTiles s2={forces.status2} s6={forces.status6} unit="Einsatzkräfte" />
      </section>

      <section className="flex flex-col gap-2">
        <Eyebrow>Qualifikationen</Eyebrow>
        <BadgeList items={qualifications} unit="verfügbar" />
      </section>

      <section className="flex flex-col gap-4 short-dash:gap-2">
        <SectionHead label="Ressourcen" onOpen={() => onNavigate("einsatzmittel")} />
        <StatusTiles s2={resources.status2} s6={resources.status6} unit="Einsatzmittel" />
      </section>

      <HelicopterBar value={resources.helicopterReadiness} />

      <section className="flex flex-col gap-2">
        <Eyebrow>Art</Eyebrow>
        <BadgeList items={resourceTypes} unit="einsatzbereit" />
      </section>
    </DashboardCard>
  )
}

function SectionHead({ label, onOpen }: { label: string; onOpen: () => void }) {
  return (
    <div className="flex items-center justify-between">
      <p className="text-xs leading-4 font-medium">{label}</p>
      <Tooltip>
        <TooltipTrigger
          render={<Button variant="ghost" size="icon-xs" aria-label={`${label} öffnen`} onClick={onOpen} />}
        >
          <ArrowRightIcon size={12} />
        </TooltipTrigger>
        <TooltipContent>{label} öffnen</TooltipContent>
      </Tooltip>
    </div>
  )
}

const STATUS_HINT = {
  2: "Einsatzbereit auf Wache",
  6: "Nicht einsatzbereit",
} as const

function StatusTiles({ s2, s6, unit }: { s2: number; s6: number; unit: string }) {
  return (
    <div className="flex gap-6">
      <StatusTile status={2} value={s2} unit={unit} />
      <StatusTile status={6} value={s6} unit={unit} />
    </div>
  )
}

function StatusTile({ status, value, unit }: { status: 2 | 6; value: number; unit: string }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <div
            className={cn(
              "flex h-[84px] w-20 cursor-default flex-col justify-between rounded-lg px-4 pt-2.5 pb-2 text-white short-dash:h-12 short-dash:w-[120px] short-dash:flex-row short-dash:items-center short-dash:py-0",
              status === 2 ? "bg-status-2" : "bg-status-6",
            )}
          />
        }
      >
        <span className="text-xs leading-4">Status {status}</span>
        <span className="text-4xl leading-10 font-bold tabular-nums short-dash:text-2xl">{value}</span>
      </TooltipTrigger>
      <TooltipContent>
        {value} {unit} · {STATUS_HINT[status]}
      </TooltipContent>
    </Tooltip>
  )
}

function BadgeList({ items, unit }: { items: Qualification[]; unit: string }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((q) => (
        <Tooltip key={q.label}>
          <TooltipTrigger
            render={
              <Badge
                variant="secondary"
                className={cn("h-[22px] cursor-default", q.available === 0 && "bg-muted opacity-50")}
              />
            }
          >
            {q.label}
          </TooltipTrigger>
          <TooltipContent>
            {q.available === 0 ? "derzeit niemand verfügbar" : `${q.available} ${unit}`}
          </TooltipContent>
        </Tooltip>
      ))}
    </div>
  )
}

function HelicopterBar({ value }: { value: number }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={<div className="flex w-[188px] cursor-default overflow-hidden rounded-lg bg-muted" />}
      >
        <div
          className="flex h-8 items-center gap-1 bg-status-2 px-2 text-white"
          style={{ width: `${value}%`, minWidth: "fit-content" }}
        >
          <HelicopterIcon size={20} />
          <span className="text-sm leading-5 font-semibold tabular-nums">{value} %</span>
        </div>
      </TooltipTrigger>
      <TooltipContent>Luftrettung · Einsatzbereitschaft {value} %</TooltipContent>
    </Tooltip>
  )
}

/* -------------------------------------------------------------- Wetter */

function WeatherCard({ asTable, setAsTable }: { asTable: boolean; setAsTable: (v: boolean) => void }) {
  const [index, setIndex] = useState(0)
  const p = weatherPoints[index]
  const step = (d: number) => setIndex((i) => (i + d + weatherPoints.length) % weatherPoints.length)

  if (asTable)
    return (
      <WeatherTable
        onPick={(i) => {
          setIndex(i)
          setAsTable(false)
        }}
        onClose={() => setAsTable(false)}
      />
    )

  const tLevel = tempLevel(p.temp)
  const wLevel = windLevel(p.wind?.speed)
  const gLevel = windLevel(p.gust?.speed)

  return (
    <DashboardCard title="Wetter" meta="aktualisiert vor 1 min" contentClassName="flex flex-col gap-8">
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <Button variant="ghost" size="icon-xs" aria-label="Vorherige Station" onClick={() => step(-1)}>
            <ArrowLeftIcon size={14} />
          </Button>
          <div className="flex flex-col items-center">
            <p className="text-base leading-6 font-medium">{p.name}</p>
            <p className="text-xs leading-4 text-muted-foreground tabular-nums">
              {p.elevation.toLocaleString("de-DE")} m
            </p>
          </div>
          <Button variant="ghost" size="icon-xs" aria-label="Nächste Station" onClick={() => step(1)}>
            <ArrowRightIcon size={14} />
          </Button>
        </div>

        <div className="flex items-start gap-4">
          <div className="flex w-[52px] flex-col gap-1">
            <CloudIcon size={32} />
            <span className="text-xs leading-4 whitespace-nowrap text-muted-foreground">{p.condition}</span>
          </div>
          <p
            className={cn(
              "text-4xl leading-10 font-light tabular-nums",
              tLevel && ["-ml-2 rounded-full px-2 text-white", WX_BG[tLevel]],
            )}
          >
            {fmtTemp(p.temp)}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-6">
        <WindCompass
          windFrom={p.wind?.dir}
          gustFrom={p.gust?.dir}
          windLevel={wLevel}
          gustLevel={gLevel}
        />
        <div className="flex flex-col gap-1 text-xs leading-4 font-medium tabular-nums">
          {p.wind ? (
            <>
              <WindLine label="Wind" w={p.wind} level={wLevel} />
              <WindLine label="Böen" w={p.gust} level={gLevel} muted />
            </>
          ) : (
            <p className="font-normal text-muted-foreground">keine Winddaten</p>
          )}
        </div>
      </div>

      <div className="flex flex-col items-start gap-6">
        <p className="text-xs leading-4 text-muted-foreground">keine Daten zu Lawinen</p>
        <Button variant="outline" size="xs" onClick={() => setAsTable(true)}>
          Als Tabelle anzeigen
        </Button>
      </div>
    </DashboardCard>
  )
}

function WindLine({
  label,
  w,
  level,
  muted,
}: {
  label: string
  w: WeatherPoint["wind"]
  level: WxLevel
  muted?: boolean
}) {
  if (!w) return null
  const text = `${w.speed} km/h ${w.dirLabel}`
  return (
    <p className={cn("flex items-center gap-1.5 whitespace-nowrap", muted ? "text-muted-foreground" : "text-foreground")}>
      {label}
      {level ? <WxBadge level={level}>{text}</WxBadge> : <span>{text}</span>}
    </p>
  )
}

export function WxBadge({ level, children }: { level: Exclude<WxLevel, null>; children: React.ReactNode }) {
  return (
    <Badge className={cn("h-[22px] border-0 px-2 text-xs font-medium text-white tabular-nums", WX_BG[level])}>
      {children}
    </Badge>
  )
}

/** Card/Wetter Tabelle – ersetzt an gleicher Stelle die Einzelansicht, nach links verbreitert */
function WeatherTable({ onPick, onClose }: { onPick: (i: number) => void; onClose: () => void }) {
  const cell = (value: React.ReactNode, level: WxLevel) =>
    level ? <WxBadge level={level}>{value}</WxBadge> : <span className="pl-2">{value}</span>
  const wind = (w: WeatherPoint["wind"]) => (w ? `${w.speed} ${w.dirLabel}` : "–")

  return (
    <DashboardCard
      title="Wetter"
      meta="aktualisiert vor 1 min"
      className="relative z-10 w-[618px] max-w-[calc(100vw-2rem)] gap-6 self-end shadow-xl"
      contentClassName="flex flex-col gap-4"
    >
      <Table className="table-fixed">
        <colgroup>
          <col className="w-[150px]" />
          <col className="w-[75px]" />
          <col className="w-[90px]" />
          <col className="w-[90px]" />
          <col className="w-[90px]" />
          <col className="w-[81px]" />
        </colgroup>
        <TableHeader className="bg-muted">
          <TableRow className="border-border hover:bg-transparent">
            {["Station", "Höhe m", "Temp. °C", "Wind km/h", "Böen km/h", "Schnee cm"].map((h, i) => (
              <TableHead
                key={h}
                className={cn("h-9 text-xs font-semibold text-muted-foreground", i === 1 ? "px-0" : "pr-0 pl-2")}
              >
                {h}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {weatherPoints.map((w, i) => (
            <Tooltip key={w.name}>
              <TooltipTrigger render={<TableRow onClick={() => onPick(i)} className="cursor-pointer border-secondary text-sm tabular-nums" />}>
                <TableCell className="h-9 py-0 pr-0 pl-2 font-semibold">{w.name}</TableCell>
                <TableCell className="h-9 px-0 py-0">{w.elevation}</TableCell>
                <TableCell className="h-9 px-0 py-0">{cell(w.temp.toLocaleString("de-DE", { maximumFractionDigits: 1 }), tempLevel(w.temp))}</TableCell>
                <TableCell className="h-9 px-0 py-0">{cell(wind(w.wind), windLevel(w.wind?.speed))}</TableCell>
                <TableCell className="h-9 px-0 py-0">{cell(wind(w.gust), windLevel(w.gust?.speed))}</TableCell>
                <TableCell className="h-9 px-0 py-0">
                  <span className="pl-2">{w.snow ?? "–"}</span>
                </TableCell>
              </TooltipTrigger>
              <TooltipContent>{w.name} in der Einzelansicht öffnen</TooltipContent>
            </Tooltip>
          ))}
        </TableBody>
      </Table>
      <div>
        <Button variant="outline" size="xs" onClick={onClose}>
          Einzelansicht anzeigen
        </Button>
      </div>
    </DashboardCard>
  )
}
