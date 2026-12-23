import { useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Eyebrow } from "@/components/dashboard-card"
import { PhoneButton } from "@/components/phone-button"
import { QualBadge } from "@/components/qual-badge"
import type { Pin } from "@/components/map/map-canvas"
import { ALARM_EVENT, DUTY_TEAM, FORECAST, HISTORY, MEANS, MEMBERS, MISSION, replyText, type AlarmStatus, type ForecastRow, type Hut, type Person } from "@/data/mission"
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

const STATUS_DOT: Record<AlarmStatus, string> = { alarmiert: "bg-amber-400", komme: "bg-status-2", abgesagt: "bg-status-6" }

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
  pins: Pin[]
  onFocusPin: (pin: Pin) => void
  events: DayEvent[]
  onOpenEvent: (e: DayEvent) => void
  onCall: (name: string) => void
}

const smallButton = "h-6 rounded-md bg-background px-2 text-xs"

/** Einsatzfenster (Figma „Einsatzfenster/ … mit Kopf V2“): Kopf mit AEG-Kontakt und sechs Tabs. */
export function MissionPanel(p: Props) {
  return (
    <section className="flex min-h-0 w-full flex-col overflow-hidden rounded-[10px] border border-border bg-card text-card-foreground shadow-xl">
      <header className="flex shrink-0 flex-col gap-3 p-4 short:gap-2 short:p-3">
        <div className="flex items-center justify-between rounded-[10px] bg-wx-danger px-2.5 py-3 text-xs leading-4 whitespace-nowrap text-white short:py-2">
          <span className="font-semibold">Aktiver Einsatz</span>
          <span>{MISSION.number}</span>
        </div>
        <h2 className="text-base leading-6 font-semibold">{MISSION.title}</h2>
        <div className="flex gap-4">
          <Button variant="outline" size="xs" className={smallButton} onClick={() => p.onOpenEvent(ALARM_EVENT)}>
            Einsatz öffnen
          </Button>
          <Button variant="outline" size="xs" className={smallButton}>
            Suchaktion planen
          </Button>
        </div>
        <Section title="Alarmiert von">
          <PersonRow person={MISSION.alarmedBy} onCall={p.onCall} />
        </Section>
      </header>

      <Tabs value={p.tab} onValueChange={(v) => p.onTab(v as PanelTab)} className="min-h-0 flex-1 gap-0">
        <TabsList variant="line" className="h-[30px]! w-full shrink-0 justify-between gap-1 border-y max-lg:overflow-x-auto max-lg:overflow-y-hidden max-lg:[scrollbar-width:none] border-border px-4 py-0">
          {TABS.map((t) => (
            <TabsTrigger key={t.id} value={t.id} className="h-full flex-none px-2.5 after:bottom-0! after:h-px!">
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>

        <div data-fit-scroll className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:thin]">
          <TabsContent value="info" data-fit-content={p.tab === "info" ? "" : undefined} className={cn("flex flex-col gap-5 p-4 short:gap-3 short:p-3", p.tab !== "info" && "hidden")}>
            <Section title="Melder">
              <PersonRow person={MISSION.reporter} onCall={p.onCall} />
            </Section>
            <Section title="Vermisste Personen">
              {MISSION.persons.map((x) => (
                <PersonRow key={x.name} person={x} onCall={p.onCall} />
              ))}
            </Section>
            <Section title="Geplante Tour">
              <div className="flex flex-col gap-2.5 short:gap-1">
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

          <TabsContent value="kraefte" data-fit-content={p.tab === "kraefte" ? "" : undefined} className={cn("flex flex-col gap-6 px-4 pt-4 pb-6 short:gap-4 short:pb-4", p.tab !== "kraefte" && "hidden")}>
            <div className="flex flex-col gap-2">
              <p className="text-xs leading-4 font-medium">Dienstmannschaft ({DUTY_TEAM.length})</p>
              {DUTY_TEAM.map((r) => (
                <div key={r.name} className="flex h-[22px] items-center gap-6">
                  <span className="flex w-[172px]">
                    <Tooltip>
                      <TooltipTrigger render={<span className="flex min-w-0 cursor-default items-center gap-2" />}>
                        <span className={cn("size-2 shrink-0 rounded-full transition-colors duration-300", STATUS_DOT[p.duty[r.name]])} />
                        <span className="truncate text-sm leading-5">{r.name}</span>
                      </TooltipTrigger>
                      <TooltipContent>{replyText(p.duty[r.name], r.reply)}</TooltipContent>
                    </Tooltip>
                  </span>
                  <span className="flex gap-1">
                    {r.quals.map((q) => (
                      <QualBadge key={q} q={q} />
                    ))}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex flex-col items-start gap-2">
              <p className="text-xs leading-4 font-medium">Weitere Bergwachtmitglieder ({MEMBERS.length})</p>
              <Button variant="outline" size="sm" className="h-7 rounded-md bg-background px-2.5 text-xs" onClick={p.onAlarmMembers}>
                {p.membersAlarmed ? "Rückmeldungen anzeigen" : "Alle nachalarmieren"}
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="mittel" data-fit-content={p.tab === "mittel" ? "" : undefined} className={cn("flex flex-col gap-1 p-2", p.tab !== "mittel" && "hidden")}>
            {MEANS.map((m) => (
              <div key={m.name} className="flex gap-3 p-2">
                <span className="mt-1.5 size-2 shrink-0 rounded-full bg-status-2" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm leading-[22px] font-medium">{m.name}</p>
                  <p className="text-xs leading-4 text-muted-foreground">{m.detail}</p>
                </div>
                <div className="w-24 shrink-0">
                  <Badge variant="secondary" className="h-[22px] px-2 text-xs">{m.state}</Badge>
                </div>
              </div>
            ))}
          </TabsContent>

          <TabsContent value="huetten" data-fit-content={p.tab === "huetten" ? "" : undefined} className={cn("flex flex-col gap-1 p-2", p.tab !== "huetten" && "hidden")}>
            {p.huts.map((h) => (
              <div key={h.name} className={cn("flex flex-col gap-2 rounded-md p-2 short:gap-1", p.activeHut === h.name && "bg-muted")}>
                <div className="flex items-center gap-2">
                  <span className={cn("size-2.5 shrink-0 rounded-full", h.status === "offen" ? "bg-amber-400" : "bg-status-2")} />
                  <p className="text-sm leading-5 font-medium">{h.name}</p>
                  <span className="ml-auto text-xs leading-4 text-muted-foreground">{h.note}</span>
                </div>
                <div className="flex flex-col items-start gap-2 pl-[18px] short:flex-row short:items-center short:justify-between">
                  <p className="text-xs leading-4 text-muted-foreground">{h.result}</p>
                  <Button
                    variant="outline"
                    size="xs"
                    className={smallButton}
                    aria-pressed={p.activeHut === h.name}
                    aria-label={`${h.name} auf der Karte anzeigen`}
                    onClick={() => p.onShowHut(h.name)}
                  >
                    Auf der Karte anzeigen
                  </Button>
                </div>
              </div>
            ))}
          </TabsContent>

          <TabsContent value="wetter" data-fit-content={p.tab === "wetter" ? "" : undefined} className={cn("p-4 short:p-3", p.tab !== "wetter" && "hidden")}>
            <Forecast />
          </TabsContent>

          <TabsContent value="verlauf" className={cn("p-4", p.tab !== "verlauf" && "hidden")}>
            <ol className="flex flex-col gap-1 border-l border-border pl-2">
              {[...p.events.filter((e) => e.time >= "21:48"), ...HISTORY].map((e, i) => (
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
    </section>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 short:gap-1.5">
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

/** Person mit Telefonnummer; in niedrigen Fenstern steht die Nummer rechts statt darunter */
function PersonRow({ person, onCall }: { person: Person; onCall: (name: string) => void }) {
  return (
    <div className="flex gap-3">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-xs font-medium text-muted-foreground">{person.initials}</span>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1 short:flex-row short:items-center short:justify-between">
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
    <div className="flex flex-col gap-2">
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
            {["Zeit", "Temp. °C", "Wind km/h", "Böen km/h", "Schnee cm"].map((h) => (
              <TableHead key={h} className="h-8 px-2 text-xs font-medium">{h}</TableHead>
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
