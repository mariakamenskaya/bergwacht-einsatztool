import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Eyebrow } from "@/components/dashboard-card"
import { WxBadge } from "@/screens/dashboard"
import { FORCES, FORECAST, MEANS, MISSION, RESCUERS, type Force, type ForecastRow, type Hut, type HutStatus } from "@/data/mission"
import { fmtTemp, tempLevel, windLevel, type WxLevel } from "@/lib/weather"
import { useState } from "react"
import type { DayEvent } from "@/data/mock"
import type { Pin } from "@/components/map/map-canvas"
import { cn } from "@/lib/utils"

export type PanelTab = "lage" | "kraefte" | "mittel" | "huetten" | "verlauf"
export type AlarmStatus = "alarmiert" | "komme"

type Props = {
  openedAt: string
  tab: PanelTab
  onTab: (t: PanelTab) => void
  alarmed: Record<string, AlarmStatus>
  onAlarmForces: () => void
  huts: Hut[]
  pins: Pin[]
  events: DayEvent[]
  onHutStatus: (name: string, status: HutStatus) => void
  onFocus: (name: string) => void
  onFocusPin: (pin: Pin) => void
}

/** Vorgeschichte vor der Alarmierung (Polizei / Angehörige) */
const HISTORY: DayEvent[] = [
  { time: "21:05", text: "Polizei erreicht keine Hütte entlang der Route" },
  { time: "20:55", text: "Alpine Einsatzgruppe übernimmt, ruft Hütten an" },
  { time: "20:30", text: "Mutter meldet beide bei der Polizei als vermisst" },
  { time: "06:40", text: "Letzter Kontakt: WhatsApp an die Mutter aus dem Zug" },
]

const FORCE_DOT: Record<Force["state"], string> = {
  bereit: "bg-status-2",
  läuft: "bg-status-2 animate-pulse",
  unterwegs: "bg-amber-400",
  eingeschränkt: "bg-alarm",
}

/** Einsatzfenster: alles, was der EL zum Einsatz auf einen Blick braucht. */
export function MissionPanel({ openedAt, tab, onTab, alarmed, onAlarmForces, huts, pins, events, onHutStatus, onFocus, onFocusPin }: Props) {
  const pending = RESCUERS.filter((r) => alarmed[r.name] === "alarmiert")
  const coming = RESCUERS.filter((r) => alarmed[r.name] === "komme")

  return (
    <section className="flex max-h-full min-h-0 flex-col overflow-hidden rounded-[10px] border border-border bg-card/95 text-card-foreground shadow-xl backdrop-blur">
      <header className="flex flex-col gap-3 border-b border-border p-4">
        {/* Alarm-Banner wie Figma */}
        <div className="flex items-center justify-between rounded-[10px] bg-wx-danger px-2.5 py-3 text-xs leading-4 whitespace-nowrap text-white">
          <div className="flex items-center gap-2">
            <span className="font-semibold">Aktiver Einsatz</span>
            <span>seit {openedAt}</span>
          </div>
          <span>{MISSION.number}</span>
        </div>
        <h2 className="text-base leading-6 font-semibold">{MISSION.title}</h2>
        <div className="flex gap-4">
          <Button variant="outline" size="sm" className="h-7 rounded-md px-2.5 text-xs" onClick={onAlarmForces}>
            Einsatzkräfte alarmieren
          </Button>
          <Button variant="outline" size="sm" className="h-7 rounded-md px-2.5 text-xs">
            Suchaktion planen
          </Button>
        </div>
      </header>

      <Tabs value={tab} onValueChange={(v) => onTab(v as PanelTab)} className="min-h-0 flex-1 gap-0">
        <TabsList variant="line" className="w-full justify-start gap-1 border-b border-border px-3">
          <TabsTrigger value="lage" className="flex-none px-2">Lage</TabsTrigger>
          <TabsTrigger value="kraefte" className="flex-none px-2">Kräfte</TabsTrigger>
          <TabsTrigger value="mittel" className="flex-none px-2">Mittel</TabsTrigger>
          <TabsTrigger value="huetten" className="flex-none px-2">Hütten</TabsTrigger>
          <TabsTrigger value="verlauf" className="flex-none px-2">Verlauf</TabsTrigger>
        </TabsList>

        <ScrollArea className="min-h-0 flex-1">
          <TabsContent value="lage" className="flex flex-col gap-5 p-4">
            <div className="flex flex-col gap-2">
              <Eyebrow>Vermisste</Eyebrow>
              {MISSION.persons.map((p) => (
                <div key={p.label} className="flex items-center gap-3">
                  <span className="grid size-8 place-items-center rounded-full bg-muted text-xs font-medium text-muted-foreground">
                    {p.initials}
                  </span>
                  <div className="text-sm leading-5">
                    <p className="font-medium">{p.label}</p>
                    <p className="text-xs text-muted-foreground">{p.detail} · Foto & Kleidung angefragt</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-1.5">
              <Eyebrow>Geplante Tour</Eyebrow>
              <button
                type="button"
                className="text-left text-sm leading-5 font-medium underline-offset-4 hover:underline"
                onClick={() => onFocus("Mittelspitze")}
              >
                {MISSION.tour}
              </button>
              <p className="text-xs leading-4 text-muted-foreground">Anreise: {MISSION.arrival}</p>
            </div>

            <Conditions />

            {pins.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <Eyebrow>Hinweise</Eyebrow>
                {pins.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onFocusPin(p)}
                    className="flex items-center gap-2 rounded-md px-1 py-1 text-left text-sm hover:bg-muted"
                  >
                    <span className="size-2.5 rotate-45 rounded-[2px] bg-sky-500" />
                    {p.label}
                  </button>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="kraefte" className="flex flex-col gap-1 p-2">
            {Object.keys(alarmed).length > 0 && (
              <div className="flex flex-col gap-4 border-b border-border px-2 pt-2 pb-4">
                <AlarmGroup title={`Alarmiert (${pending.length})`} people={pending} state="alarmiert" />
                <AlarmGroup title={`Komme (${coming.length})`} people={coming} state="komme" />
              </div>
            )}
            {FORCES.map((f) => (
              <div key={f.name} className="flex items-start gap-3 rounded-md px-2 py-2">
                <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", FORCE_DOT[f.state])} />
                <div className="min-w-0 flex-1 text-sm leading-5">
                  <div className="flex items-center gap-2">
                    <p className="font-medium">{f.name}</p>
                    <Badge variant="secondary" className="ml-auto h-5">{f.state}</Badge>
                  </div>
                  <p className="text-xs leading-4 text-muted-foreground">{f.detail}</p>
                </div>
              </div>
            ))}
          </TabsContent>

          <TabsContent value="mittel" className="flex flex-col gap-1 p-2">
            {MEANS.map((f) => (
              <div key={f.name} className="flex items-start gap-3 rounded-md px-2 py-2">
                <span className="mt-1.5 size-2 shrink-0 rounded-full bg-status-2" />
                <div className="min-w-0 flex-1 text-sm leading-5">
                  <div className="flex items-center gap-2">
                    <p className="font-medium">{f.name}</p>
                    <Badge variant="secondary" className="ml-auto h-5">{f.state}</Badge>
                  </div>
                  <p className="text-xs leading-4 text-muted-foreground">{f.detail}</p>
                </div>
              </div>
            ))}
          </TabsContent>

          <TabsContent value="huetten" className="flex flex-col gap-1 p-2">
            <p className="px-2 pt-1 pb-2 text-xs leading-4 text-muted-foreground">
              Nicht erreichte Hütten bleiben im Lagebild offen, bis jemand dort erreicht wurde.
            </p>
            {huts.map((h) => (
              <div key={h.name} className="flex flex-col gap-2 rounded-md px-2 py-2 hover:bg-muted/50">
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "size-2.5 shrink-0 rounded-full",
                      h.status === "offen" ? "bg-amber-400" : h.status === "erreicht" ? "bg-status-2" : "bg-sky-500",
                    )}
                  />
                  <button type="button" className="text-sm font-medium hover:underline" onClick={() => onFocus(h.name)}>
                    {h.name}
                  </button>
                  <span className="ml-auto text-xs text-muted-foreground">{h.note}</span>
                </div>
                {h.result && <p className="pl-4.5 text-xs leading-4 text-muted-foreground">{h.result}</p>}
                <div className="flex gap-1.5 pl-4">
                  {(["offen", "erreicht", "hinweis"] as const).map((s) => (
                    <Button
                      key={s}
                      size="xs"
                      variant={h.status === s ? "secondary" : "ghost"}
                      className={cn("h-6", h.status === s && "ring-1 ring-border")}
                      onClick={() => onHutStatus(h.name, s)}
                    >
                      {s === "offen" ? "offen" : s === "erreicht" ? "erreicht · kein Hinweis" : "Hinweis"}
                    </Button>
                  ))}
                </div>
              </div>
            ))}
          </TabsContent>

          <TabsContent value="verlauf" className="p-4">
            <ol className="relative flex flex-col gap-3 border-l border-border pl-4">
              {[...events.filter((e) => e.time >= "21:48"), ...HISTORY].map((e, i) => (
                  <li key={i} className="relative text-sm leading-5">
                    <span className="absolute top-1.5 -left-[21px] size-2 rounded-full border border-border bg-card" />
                    <span className="mr-2 text-xs text-muted-foreground tabular-nums">{e.time}</span>
                    {e.text}
                  </li>
                ))}
            </ol>
          </TabsContent>
        </ScrollArea>
      </Tabs>
    </section>
  )
}

function AlarmGroup({ title, people, state }: { title: string; people: typeof RESCUERS; state: AlarmStatus }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs leading-4 font-medium">{title}</p>
      {people.length === 0 ? (
        <p className="text-xs leading-4 text-muted-foreground">
          {state === "alarmiert" ? "Alle haben geantwortet" : "Noch keine Rückmeldung"}
        </p>
      ) : (
        people.map((p) => (
          <div key={p.name} className="flex items-center gap-2 text-sm leading-5">
            <span
              className={cn(
                "size-2 shrink-0 rounded-full",
                state === "komme" ? "bg-status-2" : "animate-pulse bg-amber-400",
              )}
            />
            <span className="w-[150px] truncate">{p.name}</span>
            <span className="flex gap-1">
              {p.quals.map((q) => (
                <Badge key={q} variant="secondary" className="h-5 px-1.5 text-[11px]">{q}</Badge>
              ))}
            </span>
          </div>
        ))
      )}
    </div>
  )
}

/* ---------------------------------------------- Bedingungen am Einsatzort */

const cell = (value: string, level: WxLevel) =>
  level ? <WxBadge level={level}>{value}</WxBadge> : <span className="pl-2">{value}</span>
const wind = (w: ForecastRow["wind"]) => (w ? `${w.speed} ${w.dirLabel}` : "–")

function Conditions() {
  const [station, setStation] = useState(FORECAST[0].name)
  const s = FORECAST.find((f) => f.name === station)!
  return (
    <div className="flex flex-col gap-2">
      <Eyebrow>Lage</Eyebrow>
      <p className="text-xs leading-4 text-muted-foreground">Wetterstationen entlang der Route · Prognose der nächsten Stunden</p>
      <div className="flex gap-1">
        {FORECAST.map((f) => (
          <Button
            key={f.name}
            size="xs"
            variant={f.name === station ? "secondary" : "ghost"}
            className={cn("h-6 px-1.5", f.name === station && "ring-1 ring-border")}
            onClick={() => setStation(f.name)}
          >
            {f.name}
          </Button>
        ))}
      </div>
      <p className="text-xs leading-4 text-muted-foreground tabular-nums">
        {s.name} · {s.elevation.toLocaleString("de-DE")} m
      </p>
      <Table className="table-fixed text-xs">
        <colgroup>
          <col className="w-[60px]" />
          <col className="w-[76px]" />
          <col className="w-[68px]" />
          <col className="w-[68px]" />
          <col />
        </colgroup>
        <TableHeader>
          <TableRow className="bg-muted hover:bg-muted">
            <TableHead className="h-8 text-xs">Zeit</TableHead>
            <TableHead className="h-8 pl-4 text-xs">Temp.</TableHead>
            <TableHead className="h-8 pl-4 text-xs">Wind</TableHead>
            <TableHead className="h-8 pl-4 text-xs">Böen</TableHead>
            <TableHead className="h-8 text-xs">Schnee</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {s.rows.map((r) => (
            <TableRow key={r.time}>
              <TableCell className={cn("py-1.5 tabular-nums", r.time === "jetzt" ? "font-medium" : "text-muted-foreground")}>
                {r.time}
              </TableCell>
              <TableCell className="py-1.5 tabular-nums">{cell(fmtTemp(r.temp), tempLevel(r.temp))}</TableCell>
              <TableCell className="py-1.5 tabular-nums">{cell(wind(r.wind), windLevel(r.wind?.speed))}</TableCell>
              <TableCell className="py-1.5 tabular-nums">{cell(wind(r.gust), windLevel(r.gust?.speed))}</TableCell>
              <TableCell className="py-1.5 tabular-nums">{r.snow != null ? `${r.snow} cm` : "–"}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="text-[11px] leading-4 text-muted-foreground">Wind und Böen in km/h</p>
    </div>
  )
}
