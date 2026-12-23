import { useEffect, useMemo, useRef, useState } from "react"
import { useTheme } from "next-themes"
import { Info as InfoIcon, Minus, Phone, Plus, RotateCcw, RotateCw, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Switch } from "@/components/ui/switch"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { CaretDownIcon, CaretUpIcon, EditIcon, LayersIcon, SearchIcon } from "@/components/icons"
import { FitHeight } from "@/components/fit-height"
import {
  ATTRIBUTION,
  MapCanvas,
  type BaseLayer,
  type MapHandle,
  type Overlays,
  type Pin,
  type ReachOverlay,
} from "@/components/map/map-canvas"
import { DEFAULT_OVERLAYS, MORE_OVERLAYS, overlayAttribution, PRIORITY_OVERLAYS } from "@/components/map/overlay-style"
import { MissionPanel, type PanelTab } from "@/screens/mission-panel"
import { MessageDialog } from "@/screens/message-dialog"
import { AlarmForcesCard } from "@/screens/alarm-forces-card"
import { DUTY_TEAM, HUT_INFO, HUTS, MEMBERS, PLACES, POSSIBLE_ROUTES, SEARCHED_AREAS, START_INFO, type AlarmStatus } from "@/data/mission"
import type { DayEvent } from "@/data/mock"
import { describe, fmtLatLon, fmtUtm, parseCoordinate, type LngLat } from "@/lib/geo"
import { useMediaQuery } from "@/hooks/use-media-query"
import { computeReach, elevationAt, renderReach } from "@/lib/reach"
import { cn } from "@/lib/utils"

type Tool = null | "pin" | "reach"
type Info = { kind: "start" } | { kind: "hut"; name: string } | { kind: "area"; id: string } | { kind: "route"; id: string }
type Props = { events: DayEvent[]; onLog: (text: string) => void }

const BANDS = [5, 15, 30, 60]
// Frei bleibender Kartenausschnitt: neben dem Einsatzfenster (PC) bzw. darüber (kleine Geräte)
const PADDING_WIDE = { left: 445, top: 40, right: 124, bottom: 40 }
const paddingNarrow = () => ({ left: 0, top: 90, right: 0, bottom: Math.round((window.innerHeight - 56) * 0.45) })

export function MissionMap({ events, onLog }: Props) {
  const { resolvedTheme } = useTheme()
  const theme = resolvedTheme === "light" ? "light" : "dark"
  const mapRef = useRef<MapHandle>(null)
  const wide = useMediaQuery("(min-width: 1024px)")
  const padding = useMemo(() => (wide ? PADDING_WIDE : paddingNarrow()), [wide])

  const [base, setBase] = useState<BaseLayer>("qgis")
  const [overlays, setOverlays] = useState<Overlays>(DEFAULT_OVERLAYS)
  const [pins, setPins] = useState<Pin[]>([])
  const [tool, setTool] = useState<Tool>(null)
  const [selected, setSelected] = useState<LngLat | null>(null)
  const [view, setView] = useState({ bearing: 0, pitch: 0 })
  const [info, setInfo] = useState<Info | null>(null)
  const [attribution, setAttribution] = useState(false)
  const activeHut = info?.kind === "hut" ? info.name : null
  const activeRoute = info?.kind === "route" ? info.id : null
  const [panelTab, setPanelTab] = useState<PanelTab>("info")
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
  const openTab = (t: PanelTab) => {
    setPanelTab(t)
    if (t !== "kraefte" || dutyStarted.current) return
    dutyStarted.current = true
    for (const { name, later } of DUTY_TEAM)
      if (later) timers.current.push(window.setTimeout(() => setDuty((d) => ({ ...d, [name]: later.status })), later.after))
  }

  // Alle weiteren Mitglieder gemeinsam alarmieren; Rückmeldungen treffen nach und nach ein (simuliert)
  const alarmMembers = () => {
    setAlarmCard(true)
    setInfo(null)
    setSelected(null)
    if (membersAlarmed) return
    setAlarmed(Object.fromEntries(MEMBERS.map((m) => [m.name, "alarmiert"])))
    onLog(`${MEMBERS.length} weitere Bergwachtmitglieder nachalarmiert`)
    const replies = MEMBERS.filter((_, i) => i % 4 !== 3)
    replies.forEach((m, i) => {
      const delay = 2500 + ((i * 2371) % 9000)
      timers.current.push(window.setTimeout(() => setAlarmed((a) => ({ ...a, [m.name]: "komme" })), delay))
    })
    timers.current.push(
      window.setTimeout(() => logRef.current(`Rückmeldungen: ${replies.length} kommen, ${MEMBERS.length - replies.length} noch offen`), 12000),
    )
  }

  const call = (name: string) => onLog(`Anruf: ${name}`)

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

  const [reachOpt, setReachOpt] = useState({ minutes: 30, night: true })
  const [reach, setReach] = useState<(ReachOverlay & { minutes: number; night: boolean; areaKm2: number; label: string }) | null>(null)
  const [busy, setBusy] = useState(false)

  // Esc beendet das aktive Werkzeug
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setTool(null)
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const runReach = async (p: LngLat, opt = reachOpt) => {
    setBusy(true)
    const r = await computeReach(p, { minutes: opt.minutes, night: opt.night })
    setBusy(false)
    if (!r) {
      onLog("Erreichbarkeit: Punkt liegt außerhalb des Geländemodells")
      return
    }
    const bands = BANDS.filter((b) => b <= opt.minutes)
    const url = renderReach(r, bands, [245, 158, 11])
    const label = describe(p, PLACES)
    setReach({ url, corners: r.corners, origin: p, minutes: opt.minutes, night: opt.night, areaKm2: r.areaKm2, label })
  }

  const onMapClick = (p: LngLat, { area, routes }: { area?: string; routes: string[] }) => {
    if (!tool && routes.length > 0) {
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
      const id = (pins.at(-1)?.id ?? 0) + 1
      const pin = { id, label: `Hinweis ${id}`, lngLat: p }
      setPins((x) => [...x, pin])
      onLog(`Hinweis ${id} gesetzt: ${describe(p, PLACES)}`)
      setTool(null)
      setSelected(p)
      return
    }
    if (tool === "reach") {
      setSelected(p)
      runReach(p)
      setTool(null)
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
        overlays={overlays}
        huts={HUTS}
        activeHut={activeHut}
        activeRoute={activeRoute}
        duty={duty}
        pins={pins}
        selected={selected}
        reach={reach}
        crosshair={tool !== null}
        padding={padding}
        onMapClick={onMapClick}
        onStartClick={() => (setInfo({ kind: "start" }), setSelected(null))}
        onHutClick={(name) => (setInfo({ kind: "hut", name }), setSelected(null))}
        onView={setView}
      />

      {/* Suche (oben links) */}
      <div className="absolute top-3 right-[146px] left-3 z-30 lg:right-auto lg:w-[421px]">
        <SearchDock
          onPick={(p, label) => {
            mapRef.current?.flyTo(p)
            setSelected(p)
            if (label) onLog(label)
          }}
        />
      </div>

      {/* Einsatzfenster: auf dem PC immer vollständig sichtbar, auf kleinen Geräten unten */}
      <FitHeight sticky min={wide ? 0.7 : 1} className="absolute inset-x-3 bottom-3 z-10 h-[45%] lg:top-[92px] lg:right-auto lg:h-auto lg:w-[421px]">
        <MissionPanel
          tab={panelTab}
          onTab={openTab}
          duty={duty}
          membersAlarmed={membersAlarmed}
          onAlarmMembers={alarmMembers}
          huts={HUTS}
          activeHut={activeHut}
          onShowHut={showHut}
          pins={pins}
          onFocusPin={(p) => {
            mapRef.current?.flyTo(p.lngLat)
            setSelected(p.lngLat)
          }}
          events={events}
          onOpenEvent={setOpenEvent}
          onCall={call}
        />
      </FitHeight>

      <MessageDialog event={openEvent} onClose={() => setOpenEvent(null)} />

      {/* Einsatzkräfte alarmieren – rechts neben dem Einsatzfenster */}
      {alarmCard && (
        <FitHeight min={wide ? 0.7 : 0.4} className="absolute inset-x-3 top-[92px] bottom-3 z-20 lg:right-3 lg:left-[445px]" innerClassName="items-start">
          <AlarmForcesCard alarmed={alarmed} onClose={() => setAlarmCard(false)} />
        </FitHeight>
      )}

      {/* Werkzeuge (oben rechts) */}
      <div className="absolute top-3 right-3 z-10 flex gap-4 rounded-[19px] border border-border bg-card/95 p-4 shadow-lg backdrop-blur">
        <ToolMenu
          tool={tool}
          setTool={setTool}
          reachOpt={reachOpt}
          setReachOpt={setReachOpt}
        />
        <LayerMenu
          base={base}
          setBase={setBase}
          overlays={overlays}
          setOverlays={(o) => {
            setOverlays(o)
            if (!o.einsaetze && (info?.kind === "route" || info?.kind === "area")) setInfo(null)
          }}
        />
      </div>

      {/* Hinweis zum aktiven Werkzeug */}
      {tool && (
        <div className="pointer-events-none absolute inset-x-3 top-[92px] z-10 flex justify-center lg:top-3 lg:right-[146px] lg:left-[445px]">
        <div className="pointer-events-auto flex items-center gap-3 rounded-full border border-border bg-card/95 py-1.5 pr-1.5 pl-4 text-sm shadow-lg backdrop-blur">
          {tool === "pin"
            ? "Klicke auf die Karte, um einen Hinweis zu setzen"
            : `Klicke auf die Karte: Erreichbarkeit in ${reachOpt.minutes} min${reachOpt.night ? " (Nacht)" : ""}`}
          <Button size="xs" variant="ghost" onClick={() => setTool(null)}>
            Abbrechen <kbd className="ml-1 text-[10px] text-muted-foreground">Esc</kbd>
          </Button>
        </div>
        </div>
      )}

      {/* Unten Mitte: Punkt-Info & Erreichbarkeit */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 z-20 flex lg:right-[70px] lg:left-[445px] lg:z-10 flex-col items-center gap-2">
        {reach && (
          <ReachLegend
            reach={reach}
            busy={busy}
            onClose={() => setReach(null)}
            onChange={(o) => {
              setReachOpt(o)
              runReach(reach.origin, o)
            }}
          />
        )}
        {info && <InfoCard info={info} onClose={() => setInfo(null)} onCall={call} />}
        {selected && !info && (
          <PointCard
            p={selected}
            onClose={() => setSelected(null)}
            onReach={() => runReach(selected)}
            onPin={() => onMapClickAsPin(selected)}
            busy={busy}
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
            {overlayAttribution(overlays)}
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

  function onMapClickAsPin(p: LngLat) {
    const id = (pins.at(-1)?.id ?? 0) + 1
    setPins((x) => [...x, { id, label: `Hinweis ${id}`, lngLat: p }])
    onLog(`Hinweis ${id} gesetzt: ${describe(p, PLACES)}`)
  }
}

/* ------------------------------------------------------------------ Suche */

function SearchDock({ onPick }: { onPick: (p: LngLat, log?: string) => void }) {
  const [q, setQ] = useState("")
  const [open, setOpen] = useState(false)

  const results = useMemo(() => {
    const s = q.trim().toLowerCase()
    if (!s) return []
    const out: { key: string; title: string; sub: string; p: LngLat; note?: string; log?: string }[] = []
    const c = parseCoordinate(q)
    if (c) {
      const [lon, lat] = c.lngLat
      out.push({
        key: "coord",
        title: describe(c.lngLat, PLACES),
        sub: `${c.format} · UTM ${fmtUtm(lat, lon)}`,
        p: c.lngLat,
        note: c.note,
        log: `Koordinate eingegeben (${c.format}${c.note ? ", korrigiert" : ""}): UTM ${fmtUtm(lat, lon)}`,
      })
    }
    for (const pl of PLACES) {
      if (pl.name.toLowerCase().includes(s))
        out.push({ key: pl.name, title: pl.name, sub: `${pl.kind}${pl.elevation ? ` · ${pl.elevation.toLocaleString("de-DE")} m` : ""}`, p: pl.lngLat })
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

function ToolMenu({
  tool,
  setTool,
  reachOpt,
  setReachOpt,
}: {
  tool: Tool
  setTool: (t: Tool) => void
  reachOpt: { minutes: number; night: boolean }
  setReachOpt: (o: { minutes: number; night: boolean }) => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            size="icon"
            aria-label="Zeichnen & Analysieren"
            className={cn("size-9 rounded-[10px]", tool && "bg-foreground text-background hover:bg-foreground/90 hover:text-background")}
          />
        }
      >
        <EditIcon size={16} />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 gap-0 p-1">
        <MenuItem
          title="Hinweis-Pin setzen"
          sub="z. B. Sichtung, Fundstück, Rückmeldung eines Trupps"
          onClick={() => (setTool("pin"), setOpen(false))}
        />
        <MenuItem
          title="Erreichbarkeit berechnen"
          sub="Wie weit kommt jemand von einem Punkt aus – nach Gelände und Steilheit"
          onClick={() => (setTool("reach"), setOpen(false))}
        />
        <div className="mx-2 my-1 flex flex-col gap-3 rounded-md bg-muted/60 px-3 py-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">Gehzeit</span>
            <div className="flex gap-1">
              {BANDS.map((m) => (
                <Button
                  key={m}
                  size="xs"
                  variant={reachOpt.minutes === m ? "default" : "ghost"}
                  className="h-6 px-2 tabular-nums"
                  onClick={() => setReachOpt({ ...reachOpt, minutes: m })}
                >
                  {m}′
                </Button>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor="night" className="text-xs font-normal text-muted-foreground">
              Nacht / Nebel (Tempo × 0,6)
            </Label>
            <Switch id="night" checked={reachOpt.night} onCheckedChange={(v) => setReachOpt({ ...reachOpt, night: v })} />
          </div>
        </div>
        <p className="px-3 pt-1 pb-2 text-[11px] leading-4 text-muted-foreground">
          Hangneigung aus Höhenmodell (~20 m), Wanderfunktion nach Tobler, weglos, Gelände über 45° gilt als nicht begehbar.
        </p>
      </PopoverContent>
    </Popover>
  )
}

function MenuItem({ title, sub, onClick }: { title: string; sub: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full flex-col items-start gap-0.5 rounded-md px-3 py-2 text-left hover:bg-muted">
      <span className="text-sm leading-5 font-medium">{title}</span>
      <span className="text-xs leading-4 text-muted-foreground">{sub}</span>
    </button>
  )
}

function LayerMenu({
  base,
  setBase,
  overlays,
  setOverlays,
}: {
  base: BaseLayer
  setBase: (b: BaseLayer) => void
  overlays: Overlays
  setOverlays: (o: Overlays) => void
}) {
  const [more, setMore] = useState(false)
  const row = ({ key, label }: (typeof MORE_OVERLAYS)[number]) => (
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
  const heading = "text-[10px] leading-4 tracking-[0.4px] text-muted-foreground uppercase"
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
        <div className="flex flex-col gap-2">
          <p className={heading}>Grundkarte</p>
          <RadioGroup value={base} onValueChange={(v) => setBase(v as BaseLayer)} className="gap-2">
            {(
              [
                ["qgis", "Einsatzkarte", "eigene Karte aus QGIS"],
                ["topo", "Topografie", "basemap.de (amtlich)"],
                ["otm", "Topo mit Höhenlinien", "OpenTopoMap"],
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
        </div>
        <div className="flex flex-col gap-2">
          <p className={heading}>Priorisierte Ebenen</p>
          {PRIORITY_OVERLAYS.map(row)}
        </div>
        <div className="flex flex-col gap-2">
          <button
            type="button"
            aria-expanded={more}
            onClick={() => setMore(!more)}
            className={cn(heading, "flex h-6 items-center gap-1.5 self-start rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring")}
          >
            Weitere Ebenen
            <span className="text-foreground">{more ? <CaretUpIcon /> : <CaretDownIcon />}</span>
          </button>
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
  onReach,
  onPin,
  busy,
}: {
  p: LngLat
  onClose: () => void
  onReach: () => void
  onPin: () => void
  busy: boolean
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
          <p className="text-sm leading-5 font-medium">{desc}</p>
          <p className="text-xs leading-4 text-muted-foreground tabular-nums">
            {elev != null ? `${Math.round(elev).toLocaleString("de-DE")} m ü. NN · ` : ""}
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
        <Button variant="outline" size="sm" onClick={onPin}>
          Als Hinweis
        </Button>
        <Button size="sm" onClick={onReach} disabled={busy}>
          {busy ? "Berechne …" : "Erreichbarkeit"}
        </Button>
      </div>
    </div>
  )
}

function ReachLegend({
  reach,
  busy,
  onClose,
  onChange,
}: {
  reach: { minutes: number; night: boolean; areaKm2: number; label: string }
  busy: boolean
  onClose: () => void
  onChange: (o: { minutes: number; night: boolean }) => void
}) {
  const bands = BANDS.filter((b) => b <= reach.minutes)
  const alphas = [0.6, 0.42, 0.28, 0.18]
  return (
    <div className="pointer-events-auto flex w-full max-w-[640px] items-center gap-4 rounded-[10px] border border-border bg-card/95 px-4 py-3 shadow-xl backdrop-blur">
      <div className="min-w-0 flex-1">
        <p className="text-sm leading-5 font-medium">
          Erreichbar in {reach.minutes} min{reach.night ? " · Nacht" : ""}
          <span className="ml-2 text-xs font-normal text-muted-foreground tabular-nums">
            {reach.areaKm2.toLocaleString("de-DE", { maximumFractionDigits: 1 })} km²
          </span>
        </p>
        <p className="truncate text-xs leading-4 text-muted-foreground">ab {reach.label.replace(/^ca\. /, "ca. ")}</p>
      </div>
      <div className="flex items-center gap-1">
        {bands.map((b, i) => (
          <span key={b} className="flex items-center gap-1 text-[11px] text-muted-foreground tabular-nums">
            <span className="h-2.5 w-4 rounded-sm" style={{ background: `rgba(245,158,11,${alphas[i]})`, outline: "1px solid rgb(245 158 11)" }} />
            {b}′
          </span>
        ))}
      </div>
      <div className="flex items-center gap-1.5">
        <Label htmlFor="night2" className="text-xs font-normal text-muted-foreground">Nacht</Label>
        <Switch id="night2" size="sm" checked={reach.night} disabled={busy} onCheckedChange={(v) => onChange({ minutes: reach.minutes, night: v })} />
      </div>
      <Button variant="ghost" size="icon-xs" aria-label="Erreichbarkeit ausblenden" onClick={onClose}>
        <X className="size-3.5" />
      </Button>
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
    title = `Startpunkt · ${START_INFO.from}`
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
    sub = status?.result ?? status?.note ?? ""
    body = (
      <div className="flex items-end gap-6">
        <dl className="grid flex-1 grid-cols-[110px_1fr] gap-x-4 gap-y-1 text-sm leading-5">
          <dt className="text-muted-foreground">Hüttenwirt</dt>
          <dd>{h.host}</dd>
          <dt className="text-muted-foreground">Telefon</dt>
          <dd className="tabular-nums">{h.phone}</dd>
          <dt className="text-muted-foreground">Öffnungszeiten</dt>
          <dd>{h.hours}</dd>
          <dt className="text-muted-foreground">Notizen</dt>
          <dd>{h.notes}</dd>
        </dl>
        <Tooltip>
          <TooltipTrigger
            render={<Button variant="outline" size="icon" aria-label={`${info.name} anrufen`} className="size-9 rounded-[10px]" onClick={() => onCall(info.name)} />}
          >
            <Phone className="size-4" strokeWidth={1.5} />
          </TooltipTrigger>
          <TooltipContent>Anrufen</TooltipContent>
        </Tooltip>
      </div>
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
    sub = "Bereits abgesucht · Alpine Einsatzgruppe Polizei"
    body = (
      <dl className="grid grid-cols-[110px_1fr] gap-x-4 gap-y-1 text-sm leading-5">
        <dt className="text-muted-foreground">Zeit</dt>
        <dd className="tabular-nums">{a.time}</dd>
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
