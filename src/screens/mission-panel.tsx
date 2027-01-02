import { useState } from "react"
import { ChevronDown, ChevronUp } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Eyebrow } from "@/components/dashboard-card"
import { PhoneButton } from "@/components/phone-button"
import { ReplyCount, RescuerRow } from "@/components/rescuer-row"
import { VehicleIllustration } from "@/components/vehicle-illustration"
import type { Pin } from "@/components/map/map-canvas"
import { ALARM_EVENT, DUTY_TEAM, FORECAST, HISTORY, MEANS, MEMBERS, MISSION, type AlarmStatus, type ForecastRow, type Hut, type Person } from "@/data/mission"
import type { DayEvent } from "@/data/mock"
import { tempLevel, windLevel, type WxLevel } from "@/lib/weather"
import { cn } from "@/lib/utils"
import { WxBadge } from "@/screens/dashboard"

export type PanelTab = "info" | "kraefte" | "mittel" | "huetten" | "wetter" | "verlauf"

const TABS: { id: PanelTab; label: string }[] = [
  { id: "info", label: "Info" },
  { id: "kraefte", label: "Kräfte" },
  { id: "mittel", label: "Mittel" },
  { id: "huetten", label: "Hütten" },
  { id: "wetter", label: "Wetter" },
  { id: "verlauf", label: "Verlauf" },
]

type Props = {
  tab: PanelTab
  onTab: (t: PanelTab) => void
  /** Rückmeldungen der Dienstmannschaft */
  duty: Record<string, AlarmStatus>
  /** Weitere Mitglieder wurden bereits nachalarmiert */
  membersAlarmed: boolean
  onAlarmMembers: () => void
  huts: Hut[]
  activeHut: string | null
  onShowHut: (name: string) => void
  activeMeans: string | null
  onShowMeans: (name: string) => void
  collapsed: boolean
  onCollapse: (v: boolean) => void
  /** Einsatzdetails: Protokoll dieses Einsatzes unter „Alarmierungen“ */
  onOpenProtocol: () => void
  pins: Pin[]
  onFocusPin: (pin: Pin) => void
  events: DayEvent[]
  onOpenEvent: (e: DayEvent) => void
  onCall: (name: string) => void
}

const smallButton = "h-6 rounded-md bg-background px-2 text-xs"

/** Einsatz-Card (Figma „3. Karte“, „Einsatzfenster / …“): Kopf mit AEG-Kontakt und sechs Tabs, lässt sich zuklappen. */
export function MissionPanel(p: Props) {
  return (
    <section className="flex min-h-0 w-full flex-col overflow-hidden rounded-[10px] border border-border bg-card text-card-foreground shadow-xl">
      <header className={cn("flex shrink-0 flex-col gap-7 px-5 pt-5", p.collapsed ? "pb-5" : "pb-6")}>
        <div className="flex flex-col gap-6">
          <div className="flex w-full items-center justify-between gap-4">
            <h2 className="text-lg leading-7 font-semibold">{MISSION.title}</h2>
            <span className="text-sm leading-5 whitespace-nowrap text-muted-foreground tabular-nums">{MISSION.number}</span>
          </div>
          {!p.collapsed && (
            <div className="flex gap-3">
              <Button className="h-10 flex-1 rounded-[10px] px-4 font-semibold">Suchaktion planen</Button>
              <Button variant="outline" className="h-10 flex-1 rounded-[10px] px-4" onClick={p.onOpenProtocol}>
                Einsatzdetails
              </Button>
            </div>
          )}
        </div>
        {!p.collapsed && (
          <Section title="Alarmiert von">
            <PersonRow person={MISSION.alarmedBy} onCall={p.onCall} />
          </Section>
        )}
      </header>

      <Tabs value={p.tab} onValueChange={(v) => p.onTab(v as PanelTab)} className={cn("min-h-0 flex-1 gap-0", p.collapsed && "hidden")}>
        <TabsList variant="line" className="h-[30px]! w-full shrink-0 justify-between gap-1 border-y max-lg:overflow-x-auto max-lg:overflow-y-hidden max-lg:[scrollbar-width:none] border-border px-5 py-0">
          {TABS.map((t) => (
            <TabsTrigger key={t.id} value={t.id} className="h-full flex-none px-2.5 after:bottom-0! after:h-px!">
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>

        <div data-fit-scroll className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:thin]">
          <TabsContent value="info" className={cn("flex flex-col gap-6 p-5", p.tab !== "info" && "hidden")}>
            <Section title="Melder">
              <PersonRow person={MISSION.reporter} onCall={p.onCall} />
            </Section>
            <Section title="Vermisste Personen">
              {MISSION.persons.map((x) => (
                <PersonRow key={x.name} person={x} onCall={p.onCall} />
              ))}
            </Section>
            <Section title="Geplante Tour">
              <div className="flex flex-col gap-2.5">
                <p className="text-sm leading-5 font-medium">{MISSION.tour}</p>
                <Lines lines={MISSION.tourNotes} />
              </div>
            </Section>
            <Section title="Hinweise">
              <Lines lines={MISSION.hints} />
              {p.pins.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {p.pins.map((pin) => (
                    <Button key={pin.id} variant="outline" size="xs" className={smallButton} onClick={() => p.onFocusPin(pin)}>
                      <span className="size-2 rotate-45 rounded-[2px] bg-sky-500" />
                      {pin.label}
                    </Button>
                  ))}
                </div>
              )}
            </Section>
          </TabsContent>

          <TabsContent value="kraefte" className={cn("flex flex-col gap-8 p-5", p.tab !== "kraefte" && "hidden")}>
            <div className="flex flex-col gap-2">
              <p className="text-xs leading-4 font-medium">
                Dienstmannschaft ({DUTY_TEAM.length})
                <ReplyCount status={DUTY_TEAM.map((r) => p.duty[r.name])} />
              </p>
              {DUTY_TEAM.map((r) => (
                <RescuerRow key={r.name} rescuer={r} status={p.duty[r.name]} reply={r.reply} />
              ))}
            </div>
            <div className="flex flex-col items-start gap-2">
              <p className="text-xs leading-4 font-medium">Weitere Bergwachtmitglieder ({MEMBERS.length})</p>
              <Button variant="outline" size="sm" className="h-7 rounded-md bg-background px-2.5 text-xs" onClick={p.onAlarmMembers}>
                {p.membersAlarmed ? "Rückmeldungen anzeigen" : "Alle nachalarmieren"}
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="mittel" className={cn("flex flex-col gap-1 px-3 py-4", p.tab !== "mittel" && "hidden")}>
            {MEANS.map((m) => (
              <Tooltip key={m.name}>
                <TooltipTrigger render={<MapRow name={m.name} active={p.activeMeans === m.name} onClick={() => p.onShowMeans(m.name)} className="h-12 items-center gap-3" />}>
                  <span className="size-2 shrink-0 rounded-full bg-status-2" />
                  <VehicleIllustration kind={m.kind} />
                  <span className="truncate text-sm leading-5 font-medium">{m.name}</span>
                </TooltipTrigger>
                <TooltipContent side="right">Einsatzbereit</TooltipContent>
              </Tooltip>
            ))}
          </TabsContent>

          <TabsContent value="huetten" className={cn("flex flex-col gap-1 px-3 py-4", p.tab !== "huetten" && "hidden")}>
            {p.huts.map((h) => (
              <MapRow key={h.name} name={h.name} active={p.activeHut === h.name} onClick={() => p.onShowHut(h.name)} className="flex-col gap-1 py-2">
                <span className="flex items-center gap-2">
                  <span className={cn("size-2.5 shrink-0 rounded-full", h.status === "offen" ? "bg-amber-400" : "bg-status-2")} />
                  <span className="text-sm leading-5 font-medium">{h.name}</span>
                </span>
                <span className="pl-[18px] text-xs leading-4 text-muted-foreground">{h.result}</span>
              </MapRow>
            ))}
          </TabsContent>

          <TabsContent value="wetter" className={cn("p-5", p.tab !== "wetter" && "hidden")}>
            <Forecast />
          </TabsContent>

          <TabsContent value="verlauf" className={cn("p-5", p.tab !== "verlauf" && "hidden")}>
            <ol className="flex flex-col gap-1 border-l border-border pl-2">
              {[...p.events.filter((e) => e.time >= "21:48" && !e.protocolOnly), ...HISTORY].map((e, i) => (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => p.onOpenEvent(e.text === ALARM_EVENT.text ? ALARM_EVENT : e)}
                    className="flex w-full gap-2 rounded-md px-2 py-1 text-left outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="w-[34px] shrink-0 text-xs leading-5 text-muted-foreground tabular-nums">{e.time}</span>
                    <span className="text-sm leading-5">{e.text}</span>
                  </button>
                </li>
              ))}
            </ol>
          </TabsContent>
        </div>
      </Tabs>

      <Button
        variant="ghost"
        className="h-[29px] w-full shrink-0 gap-1.5 rounded-none border-0 border-t border-border text-xs text-muted-foreground aria-expanded:bg-transparent aria-expanded:text-muted-foreground aria-expanded:hover:bg-muted aria-expanded:hover:text-foreground"
        aria-expanded={!p.collapsed}
        onClick={() => p.onCollapse(!p.collapsed)}
      >
        {p.collapsed ? <ChevronDown className="size-4" strokeWidth={1.5} /> : <ChevronUp className="size-4" strokeWidth={1.5} />}
        {p.collapsed ? "Aufklappen" : "Zuklappen"}
      </Button>
    </section>
  )
}

/** Mittel und Hütten: Klick auf die ganze Zeile zeigt den Eintrag auf der Karte, hervorgehoben wie im Verlauf */
function MapRow({ name, active, className, children, ...props }: { name: string; active: boolean } & React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn("flex w-full cursor-pointer rounded-md px-2 text-left outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring", active && "bg-muted", className)}
      {...props}
    >
      {children}
      <span className="sr-only">, {name} auf der Karte zeigen</span>
    </button>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-4">
      <Eyebrow>{title}</Eyebrow>
      {children}
    </div>
  )
}

function Lines({ lines }: { lines: string[] }) {
  return (
    <div className="text-xs leading-4">
      {lines.map((l) => (
        <p key={l}>{l}</p>
      ))}
    </div>
  )
}

/** Person mit Telefonnummer */
function PersonRow({ person, onCall }: { person: Person; onCall: (name: string) => void }) {
  return (
    <div className="flex gap-3">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-xs font-medium text-muted-foreground">{person.initials}</span>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <div className="min-w-0">
          <p className="text-sm leading-5 font-medium">{person.name}</p>
          <p className="text-xs leading-4 text-muted-foreground">{person.detail}</p>
        </div>
        <PhoneButton name={person.name} phone={person.phone} onCall={onCall} />
      </div>
    </div>
  )
}

/* ---------------------------------------------------------------- Wetter */

const cell = (value: string, level: WxLevel) =>
  level ? <WxBadge level={level}>{value}</WxBadge> : <span className="pl-2">{value}</span>
const wind = (w: ForecastRow["wind"]) => (w ? `${w.speed} ${w.dirLabel}` : "–")
const temp = (t: number) => t.toLocaleString("de-DE", { maximumFractionDigits: 1 })

function Forecast() {
  const [station, setStation] = useState(FORECAST[0].name)
  const s = FORECAST.find((f) => f.name === station)!
  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-1">
        {FORECAST.map((f) => (
          <Button
            key={f.name}
            size="xs"
            variant={f.name === station ? "secondary" : "ghost"}
            className="h-6 rounded-md px-1.5 text-xs"
            aria-pressed={f.name === station}
            onClick={() => setStation(f.name)}
          >
            {f.name}
          </Button>
        ))}
      </div>
      <Table className="table-fixed text-xs">
        <TableHeader>
          <TableRow className="bg-muted hover:bg-muted">
            {[["Zeit"], ["Temp.", "°C"], ["Wind", "km/h"], ["Böen", "km/h"], ["Schnee", "cm"]].map(([h, unit]) => (
              <TableHead key={h} className="h-8 px-2 text-xs font-medium">
                {h}
                {unit && <span className="font-normal text-muted-foreground"> {unit}</span>}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {s.rows.map((r) => (
            <TableRow key={r.time} className="*:h-[30px] *:px-2 *:py-0 *:tabular-nums">
              <TableCell className={r.time === "jetzt" ? "font-medium" : "text-muted-foreground"}>{r.time}</TableCell>
              <TableCell>{cell(temp(r.temp), tempLevel(r.temp))}</TableCell>
              <TableCell>{cell(wind(r.wind), windLevel(r.wind?.speed))}</TableCell>
              <TableCell>{cell(wind(r.gust), windLevel(r.gust?.speed))}</TableCell>
              <TableCell>{r.snow ?? "–"}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
