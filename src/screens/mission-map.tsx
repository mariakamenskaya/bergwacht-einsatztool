import { Fragment, useEffect, useMemo, useRef, useState } from "react"
import { useTheme } from "next-themes"
import { Info as InfoIcon, Minus, Plus, RotateCcw, RotateCw, Snowflake, Sun, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { CaretDownIcon, CaretUpIcon, EditIcon, LayersIcon, SearchIcon } from "@/components/icons"
import { FitHeight } from "@/components/fit-height"
import { PhoneButton } from "@/components/phone-button"
import {
  ATTRIBUTION,
  MapCanvas,
  type BaseLayer,
  type MapHandle,
  type Overlays,
  type Pin,
} from "@/components/map/map-canvas"
import { DEFAULT_OVERLAYS, MORE_OVERLAYS, overlayAttribution, PRIORITY_OVERLAYS, seasonOf, SLOPE_CLASSES, visibleOverlays, WINTER_OVERLAYS, type Season } from "@/components/map/overlay-style"
import { MissionPanel, type PanelTab } from "@/screens/mission-panel"
import { MessageDialog } from "@/screens/message-dialog"
import { AlarmForcesCard } from "@/screens/alarm-forces-card"
import { DUTY_TEAM, HUT_INFO, HUTS, MEANS, MEMBERS, PLACES, POSSIBLE_ROUTES, replyText, SEARCHED_AREAS, SMS_REPLIES, START_INFO, STATION, type AlarmStatus } from "@/data/mission"
import { SCENARIO_START, type DayEvent } from "@/data/mock"
import { callDetail, coordinateDetail, pinDetail, repliesDetail } from "@/data/event-details"
import { describe, fmtLatLon, fmtUtm, parseCoordinate, type LngLat } from "@/lib/geo"
import { useMediaQuery } from "@/hooks/use-media-query"
import { elevationAt } from "@/lib/elevation"
import { cn } from "@/lib/utils"

type Tool = null | "pin"
type Info = { kind: "start" } | { kind: "hut"; name: string } | { kind: "area"; id: string } | { kind: "route"; id: string } | { kind: "means"; name: string }
type Props = { events: DayEvent[]; onLog: (text: string, more?: Partial<DayEvent>) => void; onOpenProtocol: () => void }

// Frei bleibender Kartenausschnitt: neben dem Einsatzfenster (PC) bzw. darüber (kleine Geräte)
const PADDING_WIDE = { left: 445, top: 40, right: 124, bottom: 40 }
const paddingNarrow = () => ({ left: 0, top: 90, right: 0, bottom: Math.round((window.innerHeight - 56) * 0.45) })

export function MissionMap({ events, onLog, onOpenProtocol }: Props) {
  const { resolvedTheme } = useTheme()
  const theme = resolvedTheme === "light" ? "light" : "dark"
  const mapRef = useRef<MapHandle>(null)
  const wide = useMediaQuery("(min-width: 1024px)")
  const padding = useMemo(() => (wide ? PADDING_WIDE : paddingNarrow()), [wide])

  const [base, setBase] = useState<BaseLayer>("qgis")
  const [overlays, setOverlays] = useState<Overlays>(DEFAULT_OVERLAYS)
  // Beim Öffnen passend zum Datum des Einsatzes
  const [season, setSeason] = useState<Season>(() => seasonOf(SCENARIO_START))
  const shownOverlays = useMemo(() => visibleOverlays(overlays, season), [overlays, season])
  const [pins, setPins] = useState<Pin[]>([])
  const [tool, setTool] = useState<Tool>(null)
  const [selected, setSelected] = useState<LngLat | null>(null)
  const [view, setView] = useState({ bearing: 0, pitch: 0 })
  const [info, setInfo] = useState<Info | null>(null)
  const [attribution, setAttribution] = useState(false)
  const activeHut = info?.kind === "hut" ? info.name : null
  const activeMeans = info?.kind === "means" ? info.name : null
  const activeRoute = info?.kind === "route" ? info.id : null
  const activeArea = info?.kind === "area" ? info.id : null
  const [panelTab, setPanelTab] = useState<PanelTab>("info")
  const [collapsed, setCollapsed] = useState(false)
  const [openEvent, setOpenEvent] = useState<DayEvent | null>(null)
  const [alarmCard, setAlarmCard] = useState(false)
  const [alarmed, setAlarmed] = useState<Record<string, AlarmStatus>>({})
  const membersAlarmed = Object.keys(alarmed).length > 0
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const logRef = useRef(onLog)
  logRef.current = onLog

  // Rückmeldungen der Dienstmannschaft treffen kurz nach dem ersten Öffnen des Tabs „Kräfte“ ein (simuliert)
  const [duty, setDuty] = useState<Record<string, AlarmStatus>>(() => Object.fromEntries(DUTY_TEAM.map((r) => [r.name, r.status])))
  const dutyStarted = useRef(false)
  /** Jede Rückmeldung einzeln ins Einsatzprotokoll */
  const logReply = (name: string, text: string) => logRef.current(`Rückmeldung: ${text.replace(/^[KA]/, (c) => c.toLowerCase())}`, { source: name, protocolOnly: true })
  const dutyLogged = useRef(false)
  useEffect(() => {
    if (dutyLogged.current) return
    dutyLogged.current = true
    for (const r of DUTY_TEAM) if (r.status !== "alarmiert") logReply(r.name, replyText(r.status, r.reply))
  }, [])
  const openTab = (t: PanelTab) => {
    setPanelTab(t)
    if (t !== "kraefte" || dutyStarted.current) return
    dutyStarted.current = true
    for (const { name, later, reply } of DUTY_TEAM)
      if (later)
        timers.current.push(
          window.setTimeout(() => {
            setDuty((d) => ({ ...d, [name]: later.status }))
            logReply(name, replyText(later.status, reply))
          }, later.after),
        )
  }

  /** „Alle nachalarmieren“ öffnet die SMS, danach an gleicher Stelle die Rückmeldungen */
  const openAlarmCard = () => {
    setAlarmCard(true)
    setInfo(null)
    setSelected(null)
  }

  // SMS an alle weiteren Mitglieder; Rückmeldungen treffen nach und nach ein (simuliert)
  const sendSms = (message: string) => {
    setAlarmed(Object.fromEntries(MEMBERS.map((m) => [m.name, "alarmiert"])))
    onLog(`${MEMBERS.length} weitere Bergwachtmitglieder per SMS nachalarmiert`, {
      detail: { title: "Nachalarmierung per SMS", source: "Einsatzleitung", message, facts: [{ label: "Empfänger", value: `${MEMBERS.length} weitere Bergwachtmitglieder` }] },
    })
    const replies = Object.entries(SMS_REPLIES)
    replies.forEach(([name, r], i) => {
      const delay = 2500 + ((i * 2371) % 9000)
      timers.current.push(
        window.setTimeout(() => {
          setAlarmed((a) => ({ ...a, [name]: r.status }))
          logReply(name, `„${r.text}“`)
        }, delay),
      )
    })
    const coming = replies.filter(([, r]) => r.status === "komme").length
    timers.current.push(
      window.setTimeout(
        () => logRef.current(`Rückmeldungen: ${coming} kommen, ${replies.length - coming} abgesagt, ${MEMBERS.length - replies.length} noch offen`, repliesDetail()),
        12000,
      ),
    )
  }

  const call = (name: string) => onLog(`Anruf: ${name}`, callDetail(name))

  /** Hütte hervorheben, hinfliegen und Infos unten einblenden */
  const showHut = (name: string) => {
    const place = PLACES.find((x) => x.name === name)
    if (!place) return
    setSelected(null)
    setAlarmCard(false)
    setInfo({ kind: "hut", name })
    setOverlays((o) => (o.einsaetze || o.huetten ? o : { ...o, huetten: true }))
    mapRef.current?.flyTo(place.lngLat)
  }

  /** Einsatzmittel: zur Wache fliegen und Steckbrief mit Fahrer*in einblenden */
  const showMeans = (name: string) => {
    setSelected(null)
    setAlarmCard(false)
    setInfo({ kind: "means", name })
    mapRef.current?.flyTo(STATION.lngLat)
  }

  // Esc beendet das aktive Werkzeug
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setTool(null)
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  /** Nummern werden nicht neu vergeben, damit das Protokoll nach dem Löschen eindeutig bleibt */
  const pinCount = useRef(0)
  const addPin = (p: LngLat) => {
    const id = ++pinCount.current
    const label = `Hinweis ${id}`
    setPins((x) => [...x, { id, label, lngLat: p }])
    onLog(`${label} gesetzt: ${describe(p, PLACES)}`, pinDetail(label, p))
  }
  const removePin = (pin: Pin) => {
    setPins((x) => x.filter((y) => y.id !== pin.id))
    setSelected(null)
    onLog(`${pin.label} gelöscht: ${describe(pin.lngLat, PLACES)}`, pinDetail(pin.label, pin.lngLat, true))
  }
  const selectedPin = pins.find((x) => x.lngLat === selected)

  const onMapClick = (p: LngLat, { area, routes }: { area?: string; routes: string[] }) => {
    // Innerhalb einer abgesuchten Fläche zählt die Fläche, auch wenn Routen hindurchführen
    if (!tool && !area && routes.length > 0) {
      // Liegen mehrere Routen übereinander, wechselt jeder weitere Klick zur nächsten
      const next = routes[(routes.indexOf(activeRoute ?? "") + 1) % routes.length]
      setInfo({ kind: "route", id: next })
      setSelected(null)
      return
    }
    if (!tool && area) {
      setInfo({ kind: "area", id: area })
      setSelected(null)
      return
    }
    setInfo(null)
    if (tool === "pin") {
      addPin(p)
      setTool(null)
      setSelected(p)
      return
    }
    setSelected(p)
  }

  return (
    <div className="relative h-[calc(100dvh-56px)] overflow-hidden bg-background">
      <MapCanvas
        ref={mapRef}
        theme={theme}
        base={base}
        season={season}
        overlays={shownOverlays}
        huts={HUTS}
        activeHut={activeHut}
        activeMeans={activeMeans}
        activeRoute={activeRoute}
        activeArea={activeArea}
        duty={duty}
        pins={pins}
        selected={selected}
        crosshair={tool !== null}
        padding={padding}
        onMapClick={onMapClick}
        onStartClick={() => (setInfo({ kind: "start" }), setSelected(null))}
        onHutClick={(name) => (setInfo({ kind: "hut", name }), setSelected(null))}
        onMeansClick={(name) => (setInfo({ kind: "means", name }), setSelected(null))}
        onPinClick={(pin) => (setInfo(null), setSelected(pin.lngLat))}
        onView={setView}
      />

      {/* Suche (oben links) */}
      <div className="absolute top-3 right-[146px] left-3 z-30 lg:right-auto lg:w-[421px]">
        <SearchDock
          onPick={(p, log) => {
            mapRef.current?.flyTo(p)
            setSelected(p)
            if (log) onLog(log.text, log.more)
          }}
        />
      </div>

      {/* Einsatz-Card: Abstände und Schrift bleiben auch in niedrigen Fenstern gleich groß, dann scrollt der Inhalt des Tabs */}
      <div className={cn("pointer-events-none absolute inset-x-3 bottom-3 z-10 flex flex-col *:pointer-events-auto", !collapsed && "h-[45%]", "lg:top-[92px] lg:right-auto lg:h-auto lg:w-[421px]")}>
        <MissionPanel
          tab={panelTab}
          onTab={openTab}
          duty={duty}
          membersAlarmed={membersAlarmed}
          onAlarmMembers={openAlarmCard}
          huts={HUTS}
          activeHut={activeHut}
          onShowHut={showHut}
          activeMeans={activeMeans}
          onShowMeans={showMeans}
          collapsed={collapsed}
          onCollapse={setCollapsed}
          onOpenProtocol={onOpenProtocol}
          pins={pins}
          onFocusPin={(p) => {
            mapRef.current?.flyTo(p.lngLat)
            setInfo(null)
            setSelected(p.lngLat)
          }}
          events={events}
          onOpenEvent={setOpenEvent}
          onCall={call}
        />
      </div>

      <MessageDialog event={openEvent} onClose={() => setOpenEvent(null)} onCall={call} />

      {/* Einsatzkräfte alarmieren – rechts neben dem Einsatzfenster */}
      {alarmCard && (
        <FitHeight min={0.9} className="absolute inset-x-3 top-[92px] bottom-3 z-20 lg:right-3 lg:left-[445px]" innerClassName="items-start">
          <AlarmForcesCard alarmed={alarmed} sent={membersAlarmed} onSend={sendSms} onOpenProtocol={onOpenProtocol} onClose={() => setAlarmCard(false)} />
        </FitHeight>
      )}

      {/* Werkzeuge (oben rechts) */}
      <div className="absolute top-3 right-3 z-10 flex gap-4 rounded-[19px] border border-border bg-card/95 p-4 shadow-lg backdrop-blur">
        <PinButton tool={tool} setTool={setTool} />
        <LayerMenu
          base={base}
          setBase={setBase}
          season={season}
          setSeason={setSeason}
          overlays={overlays}
          setOverlays={(o) => {
            setOverlays(o)
            if (!o.einsaetze && (info?.kind === "route" || info?.kind === "area")) setInfo(null)
            if (!(o.einsaetze && o.alarme) && info?.kind === "start") setInfo(null)
          }}
        />
      </div>

      {/* Aktive Jahreszeit: Hinweis unter den Werkzeugen */}
      <Tooltip>
        <TooltipTrigger
          render={
            <div
              tabIndex={0}
              className={cn(
                "absolute top-[92px] right-3 z-10 flex h-8 items-center gap-1.5 rounded-[10px] border border-border bg-card/95 px-2.5 text-xs font-medium shadow-lg backdrop-blur outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                tool && "max-lg:hidden",
              )}
            />
          }
        >
          {season === "winter" ? <Snowflake className="size-3.5" strokeWidth={1.5} /> : <Sun className="size-3.5" strokeWidth={1.5} />}
          {season === "winter" ? "Winter" : "Sommer"}
        </TooltipTrigger>
        <TooltipContent side="left">{season === "winter" ? "Winteransicht" : "Sommeransicht"}, umschalten in den Kartenebenen</TooltipContent>
      </Tooltip>

      {/* Hinweis zum aktiven Werkzeug */}
      {tool && (
        <div className="pointer-events-none absolute inset-x-3 top-[92px] z-10 flex justify-center lg:top-3 lg:right-[146px] lg:left-[445px]">
        <div className="pointer-events-auto flex items-center gap-3 rounded-full border border-border bg-card/95 py-1.5 pr-1.5 pl-4 text-sm shadow-lg backdrop-blur">
          Klicke auf die Karte, um einen Hinweis zu setzen
          <Button size="xs" variant="ghost" onClick={() => setTool(null)}>
            Abbrechen <kbd className="ml-1 text-[10px] text-muted-foreground">Esc</kbd>
          </Button>
        </div>
        </div>
      )}

      {/* Unten Mitte: Steckbriefe */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 z-20 flex lg:right-[70px] lg:left-[445px] lg:z-10 flex-col items-center gap-2">
        {info && <InfoCard info={info} onClose={() => setInfo(null)} onCall={call} />}
        {selected && !info && (
          <PointCard
            p={selected}
            onClose={() => setSelected(null)}
            pin={selectedPin}
            onPin={() => addPin(selected)}
            onRemovePin={removePin}
          />
        )}
      </div>

      {/* Kartensteuerung (unten rechts) */}
      <div className="absolute right-3 bottom-[calc(45%+24px)] z-10 flex flex-col gap-1 lg:bottom-14 rounded-[14px] border border-border bg-card/95 p-1 shadow-lg backdrop-blur">
        <MapButton label="Hineinzoomen" onClick={() => mapRef.current?.zoomBy(1)}>
          <Plus className="size-4" strokeWidth={1.5} />
        </MapButton>
        <MapButton label="Herauszoomen" onClick={() => mapRef.current?.zoomBy(-1)}>
          <Minus className="size-4" strokeWidth={1.5} />
        </MapButton>
        <MapButton label="Ansicht nach links drehen" disabled={view.pitch <= 5} onClick={() => mapRef.current?.rotateBy(-30)}>
          <RotateCcw className="size-4" strokeWidth={1.5} />
        </MapButton>
        <MapButton label="Ansicht nach rechts drehen" disabled={view.pitch <= 5} onClick={() => mapRef.current?.rotateBy(30)}>
          <RotateCw className="size-4" strokeWidth={1.5} />
        </MapButton>
        <MapButton label="Nach Norden ausrichten" disabled={view.pitch <= 5} onClick={() => mapRef.current?.resetNorth()}>
          <svg width="16" height="16" viewBox="0 0 16 16" style={{ transform: `rotate(${-view.bearing}deg)` }}>
            <path d="M8 1.5 11 8H5z" className="fill-alarm" />
            <path d="M8 14.5 5 8h6z" className="fill-muted-foreground" />
          </svg>
        </MapButton>
        <MapButton
          label={view.pitch > 5 ? "Draufsicht (2D)" : "Schrägansicht (3D)"}
          onClick={() => mapRef.current?.setPitch(view.pitch > 5 ? 0 : 60)}
        >
          <span className="text-[11px] font-semibold">{view.pitch > 5 ? "2D" : "3D"}</span>
        </MapButton>
      </div>

      {/* Kartenquellen: mittig unter der Kartensteuerung, Text erst nach Klick */}
      <div className="absolute right-3 bottom-3 z-20 flex w-[46px] justify-center max-lg:right-auto max-lg:bottom-[calc(45%+20px)] max-lg:left-3">
        {attribution && (
          <p className="absolute right-[43px] bottom-0 max-lg:right-auto max-lg:left-[43px] flex min-h-7 w-max max-w-[min(420px,70vw)] items-center rounded-[10px] border border-border bg-card px-2.5 py-1 text-[11px] leading-4 text-card-foreground shadow-lg">
            {ATTRIBUTION[base]}
            {overlayAttribution(shownOverlays)}
          </p>
        )}
        <Button
          variant="outline"
          size="icon-sm"
          className="size-7 rounded-full bg-card shadow-lg dark:bg-card"
          aria-label="Kartenquellen"
          aria-expanded={attribution}
          onClick={() => setAttribution((v) => !v)}
        >
          <InfoIcon className="size-4" strokeWidth={1.5} />
        </Button>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ Suche */

type SearchLog = { text: string; more: Partial<DayEvent> }

function SearchDock({ onPick }: { onPick: (p: LngLat, log?: SearchLog) => void }) {
  const [q, setQ] = useState("")
  const [open, setOpen] = useState(false)

  const results = useMemo(() => {
    const s = q.trim().toLowerCase()
    if (!s) return []
    const out: { key: string; title: string; sub: string; p: LngLat; note?: string; log?: SearchLog }[] = []
    const c = parseCoordinate(q)
    if (c) {
      const [lon, lat] = c.lngLat
      out.push({
        key: "coord",
        title: describe(c.lngLat, PLACES),
        sub: `${c.format}, UTM ${fmtUtm(lat, lon)}`,
        p: c.lngLat,
        note: c.note,
        log: {
          text: `Koordinate eingegeben (${c.format}${c.note ? ", korrigiert" : ""}): UTM ${fmtUtm(lat, lon)}`,
          more: coordinateDetail(c.lngLat, c.format, c.note),
        },
      })
    }
    for (const pl of PLACES) {
      if (pl.name.toLowerCase().includes(s))
        out.push({ key: pl.name, title: pl.name, sub: `${pl.kind}${pl.elevation ? `, ${pl.elevation.toLocaleString("de-DE")} m` : ""}`, p: pl.lngLat })
    }
    return out.slice(0, 7)
  }, [q])

  const pick = (r: (typeof results)[number]) => {
    onPick(r.p, r.log)
    setOpen(false)
  }

  return (
    <div className="relative rounded-[19px] border border-border bg-card/95 p-4 shadow-lg backdrop-blur">
      <form
        className="flex"
        onSubmit={(e) => {
          e.preventDefault()
          if (results[0]) pick(results[0])
        }}
      >
        <Input
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => e.key === "Escape" && (setQ(""), setOpen(false))}
          placeholder="Region, Berg, Koordinaten, what3words..."
          className="h-9 rounded-r-none rounded-l-[10px] bg-background"
          aria-label="Ort oder Koordinaten suchen"
        />
        <Button type="submit" variant="outline" size="icon" className="size-9 rounded-l-none rounded-r-[10px] border-l-0" aria-label="Suchen">
          <SearchIcon size={16} />
        </Button>
      </form>

      {open && q && (
        <div className="absolute inset-x-4 top-[60px] z-20 overflow-hidden rounded-[10px] border border-border bg-popover text-popover-foreground shadow-xl">
          {results.length === 0 ? (
            <p className="px-3 py-3 text-xs text-muted-foreground">
              Nichts gefunden. Koordinaten z. B. als „47.5542, 12.9225“ oder „33T 345678 5269876“. what3words ist im Prototyp nicht angebunden.
            </p>
          ) : (
            results.map((r) => (
              <button
                key={r.key}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(r)}
                className="flex w-full flex-col items-start gap-0.5 px-3 py-2 text-left hover:bg-muted"
              >
                <span className="text-sm leading-5 font-medium">{r.title}</span>
                <span className="text-xs leading-4 text-muted-foreground">{r.sub}</span>
                {r.note && <span className="text-xs leading-4 text-amber-600 dark:text-amber-300">{r.note}</span>}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  )
}

/* -------------------------------------------------------------- Werkzeuge */

/** Stift: startet das Setzen eines Hinweises, ein zweiter Klick bricht ab */
function PinButton({ tool, setTool }: { tool: Tool; setTool: (t: Tool) => void }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="outline"
            size="icon"
            aria-label="Hinweis setzen"
            aria-pressed={tool === "pin"}
            className={cn("size-9 rounded-[10px]", tool && "bg-foreground text-background hover:bg-foreground/90 hover:text-background dark:bg-foreground dark:hover:bg-foreground/90")}
            onClick={() => setTool(tool ? null : "pin")}
          />
        }
      >
        <EditIcon size={16} />
      </TooltipTrigger>
      <TooltipContent side="bottom">Hinweis setzen</TooltipContent>
    </Tooltip>
  )
}

function LayerMenu({
  base,
  setBase,
  season,
  setSeason,
  overlays,
  setOverlays,
}: {
  base: BaseLayer
  setBase: (b: BaseLayer) => void
  season: Season
  setSeason: (s: Season) => void
  overlays: Overlays
  setOverlays: (o: Overlays) => void
}) {
  const [more, setMore] = useState(false)
  const row = ({ key, label }: { key?: keyof Overlays; label: string }) => (
    <Label key={label} className="flex h-5 items-center justify-between gap-2 font-normal">
      <span className="text-sm whitespace-nowrap">{label}</span>
      {key ? (
        <Switch checked={overlays[key]} onCheckedChange={(v) => setOverlays({ ...overlays, [key]: v })} />
      ) : (
        <Tooltip>
          <TooltipTrigger render={<span className="flex" />}>
            <Switch checked={false} disabled aria-label={`${label}: noch keine Daten vorhanden`} />
          </TooltipTrigger>
          <TooltipContent side="left">Noch keine Daten vorhanden</TooltipContent>
        </Tooltip>
      )}
    </Label>
  )
  return (
    <Popover>
      <PopoverTrigger render={<Button variant="outline" size="icon" aria-label="Kartenebenen" className="size-9 rounded-[10px]" />}>
        <LayersIcon size={16} />
      </PopoverTrigger>
      <PopoverContent
        align="end"
        // Bleibt auch ausgeklappt unter dem Knopf; was nicht passt, wird gescrollt
        collisionAvoidance={{ side: "none", align: "shift", fallbackAxisSide: "none" }}
        className={cn("max-h-(--available-height) gap-4 overflow-y-auto bg-card p-4 shadow-lg [scrollbar-width:thin]", more ? "w-[327px]" : "w-72")}
      >
        <Tabs value={season} onValueChange={(v) => setSeason(v as Season)}>
          <TabsList aria-label="Jahreszeit" className="w-full">
            <TabsTrigger value="sommer">Sommer</TabsTrigger>
            <TabsTrigger value="winter">Winter</TabsTrigger>
          </TabsList>
        </Tabs>
        <RadioGroup aria-label="Grundkarte" value={base} onValueChange={(v) => setBase(v as BaseLayer)} className="gap-2">
          {(
            [
              ["qgis", "Einsatzkarte", "eigene Karte aus QGIS"],
              ["topo", "Topografie", "basemap.de (amtlich)"],
              ["qgisHoehen", "Einsatzkarte mit Höhenlinien", "eigene Karte aus QGIS"],
              ["dop", "Luftbild", "DOP 40 cm, Bayern"],
            ] as const
          ).map(([v, t, s]) => (
            <Label key={v} className="flex items-center gap-3 font-normal">
              <RadioGroupItem value={v} />
              <span className="flex flex-col">
                <span className="text-sm leading-5">{t}</span>
                <span className="text-xs leading-4 text-muted-foreground">{s}</span>
              </span>
            </Label>
          ))}
        </RadioGroup>
        <Separator />
        {season === "winter" && (
          <>
            <div role="group" aria-label="Winterebenen" className="flex flex-col gap-2">
              {WINTER_OVERLAYS.map((o) => (
                <Fragment key={o.key}>
                  {row(o)}
                  {o.key === "steil" && overlays.steil && (
                    <div className="flex gap-1 text-xs leading-4 text-muted-foreground tabular-nums">
                      {SLOPE_CLASSES.map((c) => (
                        <span key={c.label} className="flex flex-1 flex-col gap-1 whitespace-nowrap">
                          <span className="h-2 rounded-full" style={{ background: c.color }} />
                          {c.label}
                        </span>
                      ))}
                    </div>
                  )}
                  {o.key === "schneetage" && overlays.schneetage && (
                    <div className="flex items-center gap-2 text-xs leading-4 text-muted-foreground tabular-nums">
                      60
                      <span className="h-2 flex-1 rounded-full" style={{ background: "linear-gradient(90deg,#f7fbff,#c6dbef,#6baed6,#2171b5,#08306b)" }} />
                      300 Tage
                    </div>
                  )}
                </Fragment>
              ))}
              <p className="text-xs leading-4 text-muted-foreground">Lawinenstriche zeigen bekannte frühere Lawinen, nicht die aktuelle Gefahr.{overlays.steil && " Ab 30° ist ein Hang steil genug für Schneebrettlawinen."}</p>
            </div>
            <Separator />
          </>
        )}
        <div role="group" aria-label="Priorisierte Ebenen" className="flex flex-col gap-2">
          {PRIORITY_OVERLAYS.map(row)}
        </div>
        <div className="flex flex-col gap-2">
          <Button variant="outline" className="justify-between" aria-expanded={more} onClick={() => setMore(!more)}>
            Weitere Ebenen
            {more ? <CaretUpIcon /> : <CaretDownIcon />}
          </Button>
          {more && MORE_OVERLAYS.map(row)}
        </div>
      </PopoverContent>
    </Popover>
  )
}

/* -------------------------------------------------------- Info-Karten */

function PointCard({
  p,
  onClose,
  pin,
  onPin,
  onRemovePin,
}: {
  p: LngLat
  onClose: () => void
  /** an diesem Punkt gesetzter Hinweis */
  pin?: Pin
  onPin: () => void
  onRemovePin: (pin: Pin) => void
}) {
  const [elev, setElev] = useState<number | null>(null)
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    let live = true
    elevationAt(p).then((e) => live && setElev(e))
    return () => {
      live = false
    }
  }, [p])
  const [lon, lat] = p
  const utm = fmtUtm(lat, lon)
  const desc = describe(p, PLACES)

  return (
    <div className="pointer-events-auto flex w-full max-w-[640px] flex-col gap-3 rounded-[10px] border border-border bg-card/95 p-4 shadow-xl backdrop-blur">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm leading-5 font-medium">{pin ? `${pin.label}: ${desc}` : desc}</p>
          <p className="text-xs leading-4 text-muted-foreground tabular-nums">
            {elev != null ? `${Math.round(elev).toLocaleString("de-DE")} m ü. NN, ` : ""}
            {fmtLatLon(lat, lon)}
          </p>
        </div>
        <Button variant="ghost" size="icon-xs" aria-label="Schließen" onClick={onClose}>
          <X className="size-3.5" />
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-1 items-center gap-2 rounded-md bg-muted px-3 py-1.5">
          <span className="text-[10px] tracking-[0.4px] text-muted-foreground uppercase">UTM</span>
          <span className="font-mono text-sm whitespace-nowrap tabular-nums">{utm}</span>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            navigator.clipboard?.writeText(`UTM ${utm} – ${desc}`)
            setCopied(true)
            setTimeout(() => setCopied(false), 1500)
          }}
        >
          {copied ? "Kopiert" : "Für Funk kopieren"}
        </Button>
        {pin ? (
          <Button variant="outline" size="sm" onClick={() => onRemovePin(pin)}>
            Hinweis löschen
          </Button>
        ) : (
          <Button variant="outline" size="sm" onClick={onPin}>
            Als Hinweis
          </Button>
        )}
      </div>
    </div>
  )
}

function MapButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  children: React.ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label={label}
            className="size-9 rounded-[10px] disabled:pointer-events-auto disabled:cursor-not-allowed"
            disabled={disabled}
            onClick={onClick}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent side="left">{disabled ? `${label} – nur in 3D` : label}</TooltipContent>
    </Tooltip>
  )
}

/* ---------------------------------------- Startpunkt, Hütten, abgesuchte Gebiete */

function InfoCard({ info, onClose, onCall }: { info: Info; onClose: () => void; onCall: (name: string) => void }) {
  let title: string
  let sub: string
  let body: React.ReactNode

  if (info.kind === "start") {
    title = `Startpunkt ${START_INFO.from}`
    sub = START_INFO.arrival
    body = (
      <div className="flex flex-wrap gap-2">
        {START_INFO.means.map((m) => (
          <span key={m.label} className="flex items-center gap-1.5 rounded-md bg-muted px-2.5 py-1 text-xs">
            <span className="font-medium">{m.label}</span>
            <span className="text-muted-foreground">{m.state}</span>
          </span>
        ))}
      </div>
    )
  } else if (info.kind === "hut") {
    const h = HUT_INFO[info.name]
    const status = HUTS.find((x) => x.name === info.name)
    title = info.name
    const place = PLACES.find((x) => x.name === info.name)!
    sub = status?.result ?? ""
    body = (
        <dl className="grid grid-cols-[110px_1fr] gap-x-4 gap-y-1 text-sm leading-5">
          <dt className="text-muted-foreground">Koordinaten</dt>
          <dd className="tabular-nums">
            UTM {fmtUtm(place.lngLat[1], place.lngLat[0])}, {place.elevation!.toLocaleString("de-DE")} m
          </dd>
          <dt className="text-muted-foreground">Öffnungszeiten</dt>
          <dd>{h.hours}</dd>
          <dt className="text-muted-foreground">Ausstattung</dt>
          <dd>{h.equipment}</dd>
          <dt className="text-muted-foreground">Hüttenwirt*in</dt>
          <dd>{h.host}</dd>
          <dt className="text-muted-foreground">Telefon</dt>
          <dd>
            <PhoneButton name={info.name} phone={h.phone} onCall={onCall} className="h-5" />
          </dd>
        </dl>
    )
  } else if (info.kind === "means") {
    const m = MEANS.find((x) => x.name === info.name)!
    title = m.name
    sub = `${m.detail === m.name ? "" : `${m.detail}, `}einsatzbereit auf der Wache`
    body = (
      <dl className="grid grid-cols-[110px_1fr] gap-x-4 gap-y-1 text-sm leading-5">
        <dt className="text-muted-foreground">{m.driver.role}</dt>
        <dd>{m.driver.name}</dd>
        <dt className="text-muted-foreground">Funk</dt>
        <dd>{m.driver.radio}</dd>
        <dt className="text-muted-foreground">Telefon</dt>
        <dd>
          <PhoneButton name={m.driver.name} phone={m.driver.phone} onCall={onCall} className="h-5" />
        </dd>
      </dl>
    )
  } else if (info.kind === "route") {
    const r = POSSIBLE_ROUTES.find((x) => x.id === info.id)!
    title = r.name
    sub = r.kind === "tour" ? "Mögliche Route am Berg" : "Möglicher Weg ab Berchtesgaden Hbf"
    body = (
      <dl className="grid grid-cols-[130px_1fr] gap-x-4 gap-y-1 text-sm leading-5">
        <dt className="text-muted-foreground">Wahrscheinlichkeit</dt>
        <dd className="flex items-center gap-3">
          <span className="font-medium tabular-nums">{r.probability} %</span>
          <span className="h-1.5 w-40 overflow-hidden rounded-full bg-muted">
            <span className="block h-full rounded-full bg-foreground" style={{ width: `${r.probability}%` }} />
          </span>
        </dd>
        <dt className="text-muted-foreground">Verlauf</dt>
        <dd>{r.course}</dd>
        <dt className="text-muted-foreground">Dafür spricht</dt>
        <dd>{r.pro}</dd>
        <dt className="text-muted-foreground">Dagegen spricht</dt>
        <dd>{r.contra}</dd>
      </dl>
    )
  } else {
    const a = SEARCHED_AREAS.find((x) => x.id === info.id)!
    title = a.name
    sub = "Bereits abgesucht"
    body = (
      <dl className="grid grid-cols-[110px_1fr] gap-x-4 gap-y-1 text-sm leading-5">
        <dt className="text-muted-foreground">Abgesucht von</dt>
        <dd>{a.by}</dd>
        <dt className="text-muted-foreground">Leitung</dt>
        <dd className="flex flex-wrap gap-x-3">
          {a.lead.name}
          <PhoneButton name={a.lead.name} phone={a.lead.phone} onCall={onCall} className="h-5" />
        </dd>
        <dt className="text-muted-foreground">Zeit</dt>
        <dd className="tabular-nums">{a.time} Uhr</dd>
        <dt className="text-muted-foreground">Vorgehen</dt>
        <dd>{a.how}</dd>
      </dl>
    )
  }

  return (
    <div className="pointer-events-auto flex w-full max-w-[640px] flex-col gap-3 rounded-[10px] border border-border bg-card/95 p-4 shadow-xl backdrop-blur">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm leading-5 font-medium">{title}</p>
          {sub && <p className="text-xs leading-4 text-muted-foreground">{sub}</p>}
        </div>
        <Button variant="ghost" size="icon-xs" aria-label="Schließen" onClick={onClose}>
          <X className="size-3.5" />
        </Button>
      </div>
      {body}
    </div>
  )
}
