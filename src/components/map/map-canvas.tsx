import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react"
import { createRoot } from "react-dom/client"
import * as maplibregl from "maplibre-gl"
import type { LayerSpecification, Map as MlMap, StyleSpecification } from "maplibre-gl"
import "maplibre-gl/dist/maplibre-gl.css"
// MapLibre 6 sucht seinen Worker erst zur Laufzeit (new URL(…, import.meta.url)); den sieht der Bundler nicht.
// Deshalb den Worker hier ausdrücklich bündeln und MapLibre die URL geben – sonst fehlt er im Produktions-Build.
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url"
import type { LngLat } from "@/lib/geo"
import { isContour, QGIS_LAYER_IDS, qgisLayers, qgisSources } from "@/components/map/qgis-style"
import "@/components/map/fade-relief"
import { overlayHint, OVERLAY_LAYER_IDS, overlayLayers, overlaySources, SYMBOL_IDS, symbolImage, WINTER_AREAS, WINTER_OVERLAYS, type OverlayKey, type Overlays, type Season } from "@/components/map/overlay-style"
import { Tooltip, TooltipContent } from "@/components/ui/tooltip"
import { VehicleIllustration } from "@/components/vehicle-illustration"
import logo from "@/assets/figma/logo.png"
import type { Hut } from "@/data/mission"
import { cn } from "@/lib/utils"
import { weatherPoints, type WeatherPoint } from "@/data/mock"
import { DUTY_TEAM, isVehicle, MEANS, type Means, PLACES, POSSIBLE_ROUTES, SEARCHED_AREAS, START, STATION, WEATHER_POSITIONS, replyText, type AlarmStatus } from "@/data/mission"

export type BaseLayer = "qgis" | "qgisHoehen" | "topo" | "dop"
/** Beide Einsatzkarten sind dieselbe Karte aus QGIS, einmal ohne und einmal mit Höhenlinien */
const isQgis = (base: BaseLayer) => base === "qgis" || base === "qgisHoehen"
const qgisVisible = (id: string, base: BaseLayer) => (isContour(id) ? base === "qgisHoehen" : isQgis(base))
/** Hintergrund der Einsatzkarten = Ton des grauen Reliefs auf ebener Fläche, damit noch fehlende Kacheln nicht auffallen */
const background = (theme: "dark" | "light", base: BaseLayer, season: Season) =>
  isQgis(base) ? (theme === "dark" ? (season === "winter" ? "#4b4d50" : "#393938") : season === "winter" ? "#dadde0" : "#d3d3d0") : theme === "dark" ? "#0a0a0a" : "#e5e7eb"
export type { Overlays }
export type Pin = { id: number; label: string; lngLat: LngLat }

export type MapHandle = {
  flyTo: (p: LngLat, zoom?: number) => void
  zoomBy: (d: number) => void
  resetNorth: () => void
  setPitch: (pitch: number) => void
  rotateBy: (deg: number) => void
}

const QGIS_ATTRIBUTION =
  "Eigene Karte (QGIS): © Bayerische Vermessungsverwaltung (CC BY 4.0). © Land Salzburg, SAGIS (CC BY 4.0). © OpenStreetMap-Mitwirkende (ODbL). Außerhalb und Gelände: AWS Terrain Tiles"

/** Quellenangaben je Grundkarte (Pflichtangabe, in der Karte hinter dem Info-Icon) */
export const ATTRIBUTION: Record<BaseLayer, string> = {
  qgis: QGIS_ATTRIBUTION,
  qgisHoehen: QGIS_ATTRIBUTION,
  topo: "© basemap.de / BKG. Gelände: AWS Terrain Tiles",
  dop: "© Bayerische Vermessungsverwaltung (DOP40, CC BY 4.0). Gelände: AWS Terrain Tiles",
}

type Props = {
  theme: "dark" | "light"
  base: BaseLayer
  /** Winter: verschneites Kartenbild der Einsatzkarten, dazu die Winterebenen */
  season: Season
  overlays: Overlays
  huts: Hut[]
  /** hervorgehobene Hütte */
  activeHut: string | null
  /** hervorgehobene mögliche Route */
  activeRoute: string | null
  /** ausgewähltes Einsatzmittel, steht an der Wache */
  activeMeans: string | null
  /** hervorgehobenes abgesuchtes Gebiet */
  activeArea: string | null
  /** Rückmeldungen der Dienstmannschaft: wer kommt, teilt seinen Standort */
  duty: Record<string, AlarmStatus>
  pins: Pin[]
  selected: LngLat | null
  crosshair: boolean
  padding: { left: number; top: number; right: number; bottom: number }
  /** area = id eines abgesuchten Gebiets, routes = ids möglicher Routen, falls dort geklickt wurde */
  onMapClick: (p: LngLat, hit: { area?: string; routes: string[] }) => void
  onStartClick: () => void
  onHutClick: (name: string) => void
  onMeansClick: (name: string) => void
  onPinClick: (pin: Pin) => void
  onView: (v: { bearing: number; pitch: number }) => void
}

const DEM = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
const BASEMAP = (v: "farbe" | "grau") =>
  `https://sgx.geodatenzentrum.de/wmts_basemapde/tile/1.0.0/de_basemapde_web_raster_${v}/default/GLOBAL_WEBMERCATOR/{z}/{y}/{x}.png`
const DOP =
  "https://geoservices.bayern.de/od/wms/dop/v1/dop40?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=by_dop40c&STYLES=&SRS=EPSG:3857&BBOX={bbox-epsg-3857}&WIDTH=512&HEIGHT=512&FORMAT=image/jpeg"

const routes = () => ({
  type: "FeatureCollection" as const,
  features: POSSIBLE_ROUTES.map((r) => ({
    type: "Feature" as const,
    properties: { id: r.id, name: r.name },
    geometry: { type: "LineString" as const, coordinates: r.coords },
  })),
})

/** Schleier über abgesuchten Flächen (Figma „3. Karte“) */
const AREA_OPACITY = 0.42

/** Platz für den Steckbrief am unteren Rand */
const CARD_HEIGHT = 200

/** Strich und Lücke in Linienbreiten */
const DASH = [3, 2.5]
/** Angeklickte Route: kürzere Striche, sie wandern entlang der Route */
const DASH_ACTIVE = [1.5, 1.25]
const DASH_COUNT = 11
/** Strichmuster in kleinen Schritten versetzt: nacheinander gesetzt wandern die Striche entlang der Route */
const DASH_STEPS = Array.from({ length: DASH_COUNT }, (_, i) => {
  const [dash, gap] = DASH_ACTIVE
  const t = (i / DASH_COUNT) * (dash + gap)
  return t < gap ? [0, t, dash, gap - t] : [t - gap, gap, dash - (t - gap), 0]
})

const overlayDefs = (dark: boolean) =>
  (Object.entries(overlayLayers(dark)) as [OverlayKey, LayerSpecification[]][]).flatMap(([key, ls]) => ls.map((l) => [key, l] as const))
const isWinterKey = (key: OverlayKey) => WINTER_OVERLAYS.some((w) => w.key === key)
const areas = () => ({
  type: "FeatureCollection" as const,
  features: SEARCHED_AREAS.map((a) => ({
    type: "Feature" as const,
    properties: { id: a.id, name: a.name },
    geometry: { type: "Polygon" as const, coordinates: [[...a.coords, a.coords[0]]] },
  })),
})

/** Alles außer den abgesuchten Flächen: verdunkelt den Rest der Karte, sobald man eine Fläche überfährt */
const outsideAreas = () => ({
  type: "Feature" as const,
  properties: {},
  geometry: {
    type: "Polygon" as const,
    coordinates: [[[-30, 20], [60, 20], [60, 70], [-30, 70], [-30, 20]], ...SEARCHED_AREAS.map((a) => [...a.coords, a.coords[0]].reverse())],
  },
})
const SPOT_LAYERS = ["searched-fill", "searched-line", "spotlight"]

// Sichtbarkeit von Anfang an richtig setzen: sonst liegen bis zum „load“-Ereignis alle Grundkarten
// übereinander (Luftbild oben) und es werden unnötig Luftbild-Kacheln geladen.
function buildStyle(theme: "dark" | "light", base: BaseLayer, season: Season, overlays: Overlays): StyleSpecification {
  const v = (on: boolean) => ({ visibility: (on ? "visible" : "none") as "visible" | "none" })
  const qgis = qgisLayers(theme === "dark", season === "winter")
  const overlay = (pick: (key: OverlayKey) => boolean) =>
    overlayDefs(theme === "dark")
      .filter(([key]) => pick(key))
      .map(([key, l]) => ({ ...l, layout: { ...l.layout, ...v(overlays[key]) } }) as LayerSpecification)
  const show = (ls: LayerSpecification[]) => ls.map((l) => ({ ...l, layout: { ...l.layout, ...v(qgisVisible(l.id, base)) } }) as LayerSpecification)
  return {
    version: 8,
    sources: {
      topo: { type: "raster", tiles: [BASEMAP("farbe")], tileSize: 256, maxzoom: 18, attribution: "© basemap.de / BKG" },
      topoGray: { type: "raster", tiles: [BASEMAP("grau")], tileSize: 256, maxzoom: 18, attribution: "© basemap.de / BKG" },
      ...qgisSources(),
      dop: {
        type: "raster",
        tiles: [DOP],
        tileSize: 512,
        attribution: "© Bayerische Vermessungsverwaltung (DOP40, CC BY 4.0)",
      },
      dem: { type: "raster-dem", tiles: [DEM], encoding: "terrarium", tileSize: 256, maxzoom: 15, attribution: "Gelände: AWS Terrain Tiles" },
      routes: { type: "geojson", data: routes() },
      ...overlaySources(),
      searched: { type: "geojson", data: areas() },
      outside: { type: "geojson", data: outsideAreas(), tolerance: 0 },
    },
    layers: [
      { id: "bg", type: "background", paint: { "background-color": background(theme, base, season) } },
      { id: "base-topo", type: "raster", source: "topo", layout: v(base === "topo" && theme === "light") },
      {
        id: "base-topo-dark",
        type: "raster",
        source: "topoGray",
        layout: v(base === "topo" && theme === "dark"),
        // Graustufen-Karte invertiert → ruhige Nachtkarte
        paint: { "raster-brightness-min": 0.84, "raster-brightness-max": 0.1, "raster-contrast": 0.05 },
      },
      // Deckt nur das Einsatzgebiet ab und läuft am Rand in ein graues Relief aus
      ...show(qgis.base),
      { id: "base-dop", type: "raster", source: "dop", layout: v(base === "dop") },
      // Schneetage und Hangneigung flächig unter den Namen, damit sie lesbar bleiben
      ...overlay((key) => WINTER_AREAS.includes(key)),
      ...show(qgis.names),
      // Winterebenen liegen unter dem Einsatz: abgesuchte Flächen und Routen bleiben obenauf und anklickbar
      ...overlay((key) => isWinterKey(key) && !WINTER_AREAS.includes(key)),
      // Von der Polizei bereits abgesucht
      { id: "searched-fill", type: "fill", source: "searched", paint: { "fill-color": "#a3a5a8", "fill-opacity": AREA_OPACITY, "fill-opacity-transition": { duration: 200, delay: 0 } } },
      {
        id: "searched-line",
        type: "line",
        source: "searched",
        layout: { "line-join": "round" },
        paint: { "line-color": "#f4f4f2", "line-width": 1.75 },
      },
      // Mögliche Wege der Vermissten: gestrichelt, der angeklickte hervorgehoben und in Bewegung
      { id: "routes-hit", type: "line", source: "routes", paint: { "line-color": "#000000", "line-width": 18, "line-opacity": 0 } },
      { id: "routes", type: "line", source: "routes", layout: { "line-join": "round" }, paint: { "line-width": 2.5, "line-dasharray": DASH } },
      {
        id: "routes-active-casing",
        type: "line",
        source: "routes",
        filter: ["==", ["get", "id"], ""],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-width": 8, "line-opacity": 0.45 },
      },
      {
        id: "routes-active",
        type: "line",
        source: "routes",
        filter: ["==", ["get", "id"], ""],
        layout: { "line-join": "round" },
        paint: { "line-width": 4, "line-dasharray": DASH_ACTIVE },
      },
      ...overlay((key) => !isWinterKey(key)),
      { id: "spotlight", type: "fill", source: "outside", paint: { "fill-color": "#0a0a0a", "fill-opacity": 0, "fill-opacity-transition": { duration: 200, delay: 0 }, "fill-antialias": false } },
    ],
  }
}

/* ------------------------------------------------------------ Marker-DOM */

function startMarker() {
  const el = document.createElement("div")
  el.className = "flex flex-col items-center gap-1"
  el.innerHTML = `
    <div class="grid size-7 place-items-center rounded-[8px] bg-alarm text-white shadow-lg ring-2 ring-white/90">
      <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor"><path d="M8 9a2.5 2.5 0 1 1 0-5a2.5 2.5 0 0 1 0 5Zm0-4a1.5 1.5 0 1 0 0 3a1.5 1.5 0 0 0 0-3Z"/><path d="M8 15L3.78 10.03c-.02-.03-.17-.23-.17-.23A5.5 5.5 0 0 1 2.5 6.5a5.5 5.5 0 0 1 11 0a5.45 5.45 0 0 1-1.11 3.3s-.15.2-.17.22L8 15ZM4.41 9.2s.12.15.14.18L8 13.45l3.46-4.07c.02-.03.14-.18.14-.18A4.45 4.45 0 0 0 12.5 6.5a4.5 4.5 0 0 0-9 0a4.45 4.45 0 0 0 .91 2.7Z"/></svg>
    </div>
    <span data-label class="rounded-md px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap shadow-sm"></span>`
  return el
}

const HUT_DOT: Record<Hut["status"], string> = {
  offen: "bg-amber-400",
  erreicht: "bg-status-2",
}

function hutMarker() {
  const el = document.createElement("div")
  el.className = "flex items-center gap-1.5"
  el.innerHTML = `<span data-dot class="size-3 rounded-full ring-2 ring-white shadow"></span><span data-label class="rounded-md px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap shadow-sm"></span>`
  return el
}

/** Kürzel der Gruppe, die eine Fläche abgesucht hat (Figma „Kürzel AEG“) */
function codeMarker(text: string) {
  const el = document.createElement("div")
  el.className = "cursor-pointer"
  el.dataset.area = ""
  el.innerHTML = `<span data-code></span>`
  el.firstElementChild!.textContent = text
  return el
}

function pinMarker() {
  const el = document.createElement("div")
  el.className = "flex flex-col items-center"
  el.innerHTML = `<span data-label class="mb-1 rounded-md bg-sky-500 px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap text-white shadow"></span><span class="size-3 rotate-45 rounded-[2px] bg-sky-500 ring-2 ring-white shadow"></span>`
  return el
}

function selectMarker() {
  const el = document.createElement("div")
  el.className = "size-4 rounded-full border-2 border-white bg-foreground/80 shadow-[0_0_0_4px_rgb(0_0_0/0.25)]"
  return el
}

/** Bergrettungswache: Logo als Kachel, damit sie sich vom roten Einsatz-Pin unterscheidet */
function stationMarker() {
  const el = document.createElement("div")
  el.className = "flex flex-col items-center gap-1"
  el.innerHTML = `<span class="grid size-9 place-items-center rounded-[10px] bg-white shadow-lg ring-2 ring-status-2"><img src="${logo}" alt="" class="h-7 w-auto" /></span><span data-label></span>`
  el.querySelector("[data-label]")!.textContent = STATION.name
  return el
}

/** Fahrzeug an der Wache, Zeichnung wie in der Einsatz-Card */
function meansMarker(m: Means) {
  const el = document.createElement("div")
  el.className = "grid h-7 w-11 cursor-pointer place-items-center rounded-md shadow [&_svg]:h-5 [&_svg]:w-[38px]"
  const slot = document.createElement("span")
  el.append(slot)
  createRoot(slot).render(<VehicleIllustration kind={m.kind} />)
  return el
}
/** Breite je Fahrzeug samt Abstand, damit mehrere nebeneinander über der Wache stehen */
const MEANS_STEP = 48

function rescuerMarker(name: string) {
  const el = document.createElement("div")
  el.className = "grid size-6 place-items-center rounded-full bg-status-2 text-[10px] font-semibold text-white shadow ring-2 ring-white"
  el.textContent = name.split(", ").map((x) => x[0]).join("")
  return el
}

function weatherMarker(w: WeatherPoint) {
  const el = document.createElement("div")
  el.className = "flex items-center gap-1.5"
  el.innerHTML = `<span class="size-3 rounded-[3px] bg-sky-500 ring-2 ring-white shadow"></span><span data-label></span>`
  el.querySelector("[data-label]")!.textContent = `${w.name} ${num(w.temp)} °C`
  return el
}

const num = (n: number) => n.toLocaleString("de-DE", { maximumFractionDigits: 1 })
const weatherHint = (w: WeatherPoint) =>
  [
    `${w.name}, ${w.elevation} m: ${w.condition}, ${num(w.temp)} °C`,
    w.wind && `Wind ${w.wind.speed} km/h ${w.wind.dirLabel}`,
    w.gust && `Böen ${w.gust.speed} km/h ${w.gust.dirLabel}`,
    w.snow != null && `Schnee ${w.snow} cm`,
  ]
    .filter(Boolean)
    .join(", ")

const LABEL = "rounded-md px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap shadow-sm"
const labelClass = (theme: "dark" | "light") =>
  theme === "dark"
    ? "bg-[#171717]/90 text-[#fafafa] transition-colors group-hover:bg-[#404040]"
    : "bg-white/90 text-[#0a0a0a] transition-colors group-hover:bg-[#d4d4d4]"

maplibregl.setWorkerUrl(workerUrl)

/** In 3D zeichnet MapLibre Flächen nur einmal und merkt sie sich: nach einem weichen Farbwechsel neu zeichnen, sonst bleibt die alte Farbe */
const redrawDraped = (map: MlMap, after: number) =>
  window.setTimeout(() => {
    if (!map.style) return
    map.style.fire("data", { dataType: "style" })
    map.triggerRepaint()
  }, after)

/** Ausschnitt beim Öffnen */
const OVERVIEW: [LngLat, LngLat] = [
  [12.858, 47.538],
  [13.012, 47.632],
]

/* ------------------------------------------------------------ Component */

export const MapCanvas = forwardRef<MapHandle, Props>(function MapCanvas(props, ref) {
  const { theme, base, season, overlays, huts, activeHut, activeRoute, activeMeans, activeArea, duty, pins, selected, crosshair, padding, onMapClick, onStartClick, onHutClick, onMeansClick, onPinClick, onView } = props
  const hostRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MlMap | null>(null)
  const [loaded, setLoaded] = useState(false)
  /** Gelände nur in der geneigten Ansicht: in der Draufsicht würde es die Beschriftungen verzerren */
  const [tilted, setTilted] = useState(false)
  /** Weit herausgezoomt würden sich die Kürzel der abgesuchten Flächen überdecken */
  const [far, setFar] = useState(false)
  /** Tooltip auf der Karte, gleiche Komponente wie im Dashboard */
  const [hint, setHint] = useState<{ text: string; anchor: Element | { getBoundingClientRect: () => DOMRect } } | null>(null)
  const movedRef = useRef(false)
  const clickRef = useRef(onMapClick)
  const viewRef = useRef(onView)
  clickRef.current = onMapClick
  viewRef.current = onView
  const startClickRef = useRef(onStartClick)
  const hutClickRef = useRef(onHutClick)
  startClickRef.current = onStartClick
  hutClickRef.current = onHutClick
  const meansClickRef = useRef(onMeansClick)
  meansClickRef.current = onMeansClick

  const pinClickRef = useRef(onPinClick)
  pinClickRef.current = onPinClick

  const startRef = useRef<maplibregl.Marker | null>(null)
  const stationRef = useRef<maplibregl.Marker | null>(null)
  const rescuerRefs = useRef(new Map<string, maplibregl.Marker>())
  const weatherRefs = useRef<maplibregl.Marker[]>([])
  const hutRefs = useRef(new Map<string, maplibregl.Marker>())
  const meansRefs = useRef<{ means: Means; marker: maplibregl.Marker }[]>([])
  const labelRefs = useRef<{ id: string; marker: maplibregl.Marker }[]>([])
  const pinRefs = useRef(new Map<number, maplibregl.Marker>())
  const selRef = useRef<maplibregl.Marker | null>(null)

  useImperativeHandle(ref, () => ({
    flyTo: (p, zoom = 14.5) => {
      movedRef.current = true
      mapRef.current?.flyTo({ center: p, zoom, duration: 1400, essential: true })
    },
    zoomBy: (d) => {
      movedRef.current = true
      const m = mapRef.current
      if (m) m.easeTo({ zoom: m.getZoom() + d, duration: 300 })
    },
    resetNorth: () => mapRef.current?.easeTo({ bearing: 0, duration: 500 }),
    // 3D: leicht gedreht von Nordosten (Berchtesgaden) auf das Massiv; 2D: wieder Norden oben
    setPitch: (pitch) => {
      movedRef.current = true
      mapRef.current?.easeTo(pitch > 0 ? { pitch, bearing: -25, duration: 900 } : { pitch: 0, bearing: 0, duration: 700 })
    },
    rotateBy: (deg) => {
      const m = mapRef.current
      if (m) m.easeTo({ bearing: m.getBearing() + deg, duration: 500 })
    },
  }))

  /** Marker mit Tooltip statt Browser-Hinweis (title) */
  const markerHint = (el: HTMLElement, text: string) => {
    el.setAttribute("aria-label", text)
    el.addEventListener("mouseenter", () => setHint({ text, anchor: el }))
    el.addEventListener("mouseleave", () => setHint(null))
    // Kartenbewegungen unter dem Marker sollen den Tooltip nicht wieder ausblenden
    el.addEventListener("mousemove", (e) => e.stopPropagation())
  }

  /** Abgesuchte Flächen hervorheben, alles andere (Karte und Marker) tritt zurück */
  const spotRef = useRef(false)
  const spotlight = (on: boolean) => {
    const map = mapRef.current
    if (!map || spotRef.current === on || !map.getLayer("spotlight")) return
    spotRef.current = on
    hostRef.current!.classList.toggle("map-spotlight", on)
    map.setPaintProperty("spotlight", "fill-opacity", on ? 0.6 : 0)
    map.setPaintProperty("searched-fill", "fill-opacity", on ? 0.6 : AREA_OPACITY)
    redrawDraped(map, 260)
  }

  // Karte einmalig aufbauen
  useEffect(() => {
    const map = new maplibregl.Map({
      container: hostRef.current!,
      style: buildStyle(theme, base, season, overlays),
      // Start wie im Entwurf: Draufsicht, Norden oben. Ausschnitt: Blaueishütte bis Hbf, Südspitze bis Bischofswiesen
      center: [12.94, 47.585],
      zoom: 12,
      pitch: 0,
      bearing: 0,
      maxPitch: 80,
      minZoom: 9,
      maxZoom: 18,
      attributionControl: false,
      canvasContextAttributes: { antialias: true },
    })
    mapRef.current = map
    if (import.meta.env.DEV) Object.assign(window, { __map: map })
    // Ausschnitt sofort setzen, nicht erst nach „load“ (das kann bei langsamen Kacheln Sekunden dauern)
    map.setPadding(padding)
    const fit = () => map.fitBounds(OVERVIEW, { padding: 24, duration: 0 })
    fit()
    // Fenstergröße geändert: Überblick neu einpassen, solange noch niemand die Karte bewegt hat
    map.on("resize", () => !movedRef.current && fit())
    const moved = (e: { originalEvent?: unknown }) => {
      if (e.originalEvent) movedRef.current = true
    }
    map.on("dragstart", moved)
    map.on("zoomstart", moved)
    map.on("rotatestart", moved)
    // Nicht "load": das wartet auf alle Kacheln, ein langsamer Kartenserver würde sonst die Ebenen blockieren
    map.once("style.load", () => {
      // QGIS-Symbole vorab zeichnen: nachgereichte Bilder fehlen sonst, bis sich die Karte neu aufbaut
      for (const id of SYMBOL_IDS) {
        const s = symbolImage(id)
        if (s && !map.hasImage(id)) map.addImage(id, s.image, { pixelRatio: s.pixelRatio })
      }
      map.setSky({ "sky-color": "#0a0a0a", "horizon-color": "#1c1d20", "fog-color": "#0a0a0a", "sky-horizon-blend": 0.6, "horizon-fog-blend": 0.6, "fog-ground-blend": 0.2 })
      setLoaded(true)
    })
    map.on("click", (e) => {
      const ids = (layer: string) =>
        map.getLayer(layer) ? [...new Set(map.queryRenderedFeatures(e.point, { layers: [layer] }).map((f) => f.properties.id as string))] : []
      clickRef.current([e.lngLat.lng, e.lngLat.lat], { area: ids("searched-fill")[0], routes: ids("routes-hit") })
    })
    // Überfahren: Zeiger und Tooltip für Routen, abgesuchte Gebiete und zugeschaltete Ebenen
    const hover = ["routes-hit", "searched-fill", ...OVERLAY_LAYER_IDS.filter((id) => !["ov-radar", "ov-schneetage", "ov-steil", "ov-lawine-rand"].includes(id))]
    let hinted = ""
    const clearHint = () => {
      if (hinted) setHint(null)
      hinted = ""
    }
    map.on("mousemove", (e) => {
      if (!map.getLayer("routes-hit")) return
      const { x, y } = e.point
      const fs = map.queryRenderedFeatures([[x - 4, y - 4], [x + 4, y + 4]], { layers: hover })
      if (!crosshairRef.current) map.getCanvas().style.cursor = fs.some((f) => f.layer.id === "routes-hit" || f.layer.id === "searched-fill") ? "pointer" : ""
      const onArea = map.queryRenderedFeatures(e.point, { layers: ["searched-fill"] }).length > 0
      spotlight(onArea && !crosshairRef.current)
      // Innerhalb einer abgesuchten Fläche zählt die Fläche, auch wenn Routen hindurchführen
      const f = fs.find((f) => (f.layer.id === "searched-fill") === onArea) ?? fs[0]
      const text = !f
        ? ""
        : f.layer.id === "routes-hit"
          ? `Mögliche Route: ${f.properties.name}`
          : f.layer.id === "searched-fill"
            ? `Bereits abgesucht: ${f.properties.name}`
            : overlayHint(f.layer.id, f.properties)
      if (!text) return clearHint()
      hinted = text
      const box = map.getCanvas().getBoundingClientRect()
      const rect = new DOMRect(box.left + x, box.top + y - 6, 0, 0)
      setHint({ text, anchor: { getBoundingClientRect: () => rect } })
    })
    map.on("mouseout", () => (clearHint(), spotlight(false)))
    map.on("movestart", () => (clearHint(), spotlight(false)))
    const emit = () => {
      viewRef.current({ bearing: map.getBearing(), pitch: map.getPitch() })
      setTilted(map.getPitch() > 5)
      setFar(map.getZoom() < 11.2)
    }
    map.on("move", emit)
    // 2D bleibt immer genordet (der Norden-Button ist dort deaktiviert)
    map.on("rotateend", () => {
      if (map.getPitch() <= 5 && Math.abs(map.getBearing()) > 0.1) map.easeTo({ bearing: 0, pitch: 0, duration: 300 })
    })
    emit()

    const startEl = startMarker()
    markerHint(startEl, `${START.name} – Startpunkt (letzter bekannter Ort)`)
    startEl.classList.add("group", "cursor-pointer")
    startEl.addEventListener("click", (e) => {
      e.stopPropagation()
      startClickRef.current()
    })
    startRef.current = new maplibregl.Marker({ element: startEl, anchor: "bottom" }).setLngLat(START.lngLat).addTo(map)

    labelRefs.current = SEARCHED_AREAS.map((a) => {
      const el = codeMarker(a.code)
      markerHint(el, `Bereits abgesucht: ${a.name}`)
      el.addEventListener("mouseenter", () => spotlight(true))
      el.addEventListener("mouseleave", () => spotlight(false))
      el.addEventListener("click", (e) => {
        e.stopPropagation()
        clickRef.current(a.codeAt, { area: a.id, routes: [] })
      })
      return { id: a.id, marker: new maplibregl.Marker({ element: el, offset: a.codeOffset }).setLngLat(a.codeAt).addTo(map) }
    })

    const stationEl = stationMarker()
    markerHint(stationEl, `Bergrettungswache, auf Wache: ${MEANS.filter((m) => m.state === "Wache").map((m) => m.name).join(", ")}`)
    stationRef.current = new maplibregl.Marker({ element: stationEl, anchor: "top", offset: [0, -18] }).setLngLat(STATION.lngLat).addTo(map)
    meansRefs.current = MEANS.map((m) => {
      const el = meansMarker(m)
      markerHint(el, `${m.name}, einsatzbereit auf Wache`)
      el.addEventListener("click", (e) => {
        e.stopPropagation()
        meansClickRef.current(m.name)
      })
      return { means: m, marker: new maplibregl.Marker({ element: el, anchor: "bottom" }).setLngLat(STATION.lngLat).addTo(map) }
    })
    for (const r of DUTY_TEAM) {
      if (!r.position) continue
      const el = rescuerMarker(r.name)
      el.style.display = "none"
      markerHint(el, `${r.name}: ${replyText("komme", r.reply)}`)
      rescuerRefs.current.set(r.name, new maplibregl.Marker({ element: el }).setLngLat(r.position).addTo(map))
    }
    weatherRefs.current = weatherPoints.map((w) => {
      const el = weatherMarker(w)
      markerHint(el, weatherHint(w))
      return new maplibregl.Marker({ element: el, anchor: "left", offset: [-6, 18] }).setLngLat(WEATHER_POSITIONS[w.name]).addTo(map)
    })

    return () => {
      map.remove()
      mapRef.current = null
      hutRefs.current.clear()
      rescuerRefs.current.clear()
      pinRefs.current.clear()
      selRef.current = null
      setLoaded(false)
    }
  }, [])

  // Theme & Grundkarte
  useEffect(() => {
    const map = mapRef.current
    if (!map || !loaded) return
    const vis = (id: string, on: boolean) => map.setLayoutProperty(id, "visibility", on ? "visible" : "none")
    vis("base-topo", base === "topo" && theme === "light")
    vis("base-topo-dark", base === "topo" && theme === "dark")
    for (const id of QGIS_LAYER_IDS) vis(id, qgisVisible(id, base))
    vis("base-dop", base === "dop")
    for (const id of ["routes-hit", "routes", "routes-active-casing", "routes-active", ...SPOT_LAYERS]) vis(id, overlays.einsaetze)
    const dark = theme === "dark"
    for (const [key, l] of overlayDefs(dark)) {
      vis(l.id, overlays[key])
      for (const [k, value] of Object.entries(l.paint ?? {})) map.setPaintProperty(l.id, k as "line-color", value as string)
    }
    const qgis = qgisLayers(dark, season === "winter")
    for (const l of [...qgis.base, ...qgis.names])
      for (const [k, value] of Object.entries(l.paint ?? {})) map.setPaintProperty(l.id, k as "line-color", value as string)
    map.setPaintProperty("base-dop", "raster-brightness-max", dark ? 0.78 : 1)
    map.setPaintProperty("routes", "line-color", dark ? "#fafafa" : "#171717")
    map.setPaintProperty("routes-active", "line-color", dark ? "#fafafa" : "#171717")
    map.setPaintProperty("routes-active-casing", "line-color", dark ? "#0a0a0a" : "#ffffff")
    map.setPaintProperty("searched-fill", "fill-color", dark ? "#a3a5a8" : "#6b6e73")
    map.setPaintProperty("searched-line", "line-color", dark ? "#f4f4f2" : "#171717")
    map.setPaintProperty("bg", "background-color", background(theme, base, season))
    map.setSky(
      dark
        ? { "sky-color": "#0a0a0a", "horizon-color": "#1c1d20", "fog-color": "#0a0a0a", "sky-horizon-blend": 0.6, "horizon-fog-blend": 0.6, "fog-ground-blend": 0.2 }
        : { "sky-color": "#dfe6ee", "horizon-color": "#f4f5f7", "fog-color": "#eef0f3", "sky-horizon-blend": 0.6, "horizon-fog-blend": 0.6, "fog-ground-blend": 0.2 },
    )
    const t = redrawDraped(map, 600)
    return () => window.clearTimeout(t)
  }, [loaded, theme, base, season, overlays])

  // Wieder online: das graue Relief und das 3D-Gelände nachladen, die ohne Verbindung flach geblieben sind
  useEffect(() => {
    const map = mapRef.current
    if (!map || !loaded) return
    const reload = () => ["qgisRand", "dem"].forEach((id) => map.refreshTiles(id))
    window.addEventListener("online", reload)
    return () => window.removeEventListener("online", reload)
  }, [loaded])

  useEffect(() => {
    if (loaded) mapRef.current?.setTerrain(tilted ? { source: "dem", exaggeration: 1.2 } : null)
  }, [loaded, tilted])

  // Angeklickte Route: nur sie bleibt kräftig, ihre Striche wandern in Gehrichtung
  useEffect(() => {
    const map = mapRef.current
    if (!map || !loaded) return
    map.setFilter("routes-active", ["==", ["get", "id"], activeRoute ?? ""])
    map.setFilter("routes-active-casing", ["==", ["get", "id"], activeRoute ?? ""])
    map.setPaintProperty("routes", "line-opacity", activeRoute ? ["case", ["==", ["get", "id"], activeRoute], 0, 0.25] : 1)
    const coords = POSSIBLE_ROUTES.find((r) => r.id === activeRoute)?.coords
    if (coords) {
      // Verdeckt der Steckbrief unten einen Teil der Route, den Ausschnitt anpassen
      const covered = map.getContainer().clientHeight - map.getPadding().bottom! - CARD_HEIGHT
      if (coords.some((c) => map.project(c).y > covered)) {
        movedRef.current = true
        const box = coords.reduce((b, c) => b.extend(c), new maplibregl.LngLatBounds(coords[0], coords[0]))
        map.fitBounds(box, { padding: { top: 60, left: 60, right: 60, bottom: CARD_HEIGHT + 20 }, maxZoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch(), duration: 700 })
      }
    }
    if (!activeRoute || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let step = 0
    const t = window.setInterval(() => {
      step = (step + 1) % DASH_STEPS.length
      map.setPaintProperty("routes-active", "line-dasharray", DASH_STEPS[step])
    }, 50)
    return () => clearInterval(t)
  }, [loaded, activeRoute])

  // Standorte (Wache, anfahrende Einsatzkräfte), Alarm, Wetterstationen
  useEffect(() => {
    const show = (m: maplibregl.Marker | null, on: boolean) => m && (m.getElement().style.display = on ? "" : "none")
    // Der Startpunkt gehört zum Einsatz: ohne „Aktive Einsätze“ ist er immer ausgeblendet
    show(startRef.current, overlays.einsaetze && overlays.alarme)
    show(stationRef.current, overlays.standorte || overlays.stuetzpunkte || activeMeans !== null)
    // Retter-Standorte zeigt auch die Fahrzeuge; ein ausgewähltes Mittel ist immer zu sehen
    const shown = meansRefs.current.filter(({ means }) => means.name === activeMeans || (overlays.standorte && isVehicle(means)))
    for (const { means, marker } of meansRefs.current) {
      const i = shown.findIndex((x) => x.means === means)
      show(marker, i >= 0)
      const active = means.name === activeMeans
      const el = marker.getElement()
      el.style.zIndex = active ? "2" : ""
      for (const [c, on] of [["bg-[#404040]", theme === "dark"], ["bg-white", theme === "light"], ["ring-2", active], ["ring-white", active && theme === "dark"], ["ring-[#171717]", active && theme === "light"]] as const)
        el.classList.toggle(c, on)
      if (i >= 0) marker.setOffset([(i - (shown.length - 1) / 2) * MEANS_STEP, -26])
    }
    for (const [name, m] of rescuerRefs.current) show(m, overlays.standorte && duty[name] === "komme")
    for (const m of weatherRefs.current) show(m, overlays.wetter)
    for (const m of [stationRef.current, ...weatherRefs.current]) {
      const label = m?.getElement().querySelector("[data-label]")
      if (label) label.className = `${LABEL} ${labelClass(theme)}`
    }
  }, [overlays, duty, activeMeans, theme, loaded])

  // Kürzel an den abgesuchten Flächen; die ausgewählte Fläche hat einen kräftigeren Rand und ein umgekehrt eingefärbtes Kürzel
  useEffect(() => {
    for (const { id, marker } of labelRefs.current) {
      const el = marker.getElement()
      const active = id === activeArea
      el.style.display = overlays.einsaetze && (!far || active) ? "" : "none"
      el.style.zIndex = active ? "2" : ""
      const inverted = active !== (theme === "light")
      el.querySelector("[data-code]")!.className = cn(
        "block rounded-[4px] border px-1 py-0.5 text-[11px] leading-[15px] font-semibold",
        inverted ? "border-[#171717] bg-[#f4f4f2] text-[#111111]" : "border-[#f4f4f2] bg-[#111111] text-white",
      )
    }
    if (loaded) mapRef.current?.setPaintProperty("searched-line", "line-width", ["case", ["==", ["get", "id"], activeArea ?? ""], 3.5, 1.75])
  }, [overlays.einsaetze, activeArea, far, theme, loaded])

  // Startpunkt-Label
  useEffect(() => {
    const el = startRef.current?.getElement().querySelector<HTMLElement>("[data-label]")
    if (el) {
      el.className = `rounded-[5px] px-1.5 py-px text-[10px] leading-[14px] font-medium whitespace-nowrap shadow-sm ${labelClass(theme)}`
      el.textContent = "Startpunkt"
    }
  }, [theme])

  // Hütten
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    for (const h of huts) {
      const place = PLACES.find((p) => p.name === h.name)
      if (!place) continue
      let m = hutRefs.current.get(h.name)
      if (!m) {
        const hutEl = hutMarker()
        hutEl.classList.add("group", "cursor-pointer")
        markerHint(hutEl, `${h.name}: ${h.status === "offen" ? "noch offen (nicht erreicht)" : "erreicht, kein Hinweis"}`)
        hutEl.addEventListener("click", (e) => {
          e.stopPropagation()
          hutClickRef.current(h.name)
        })
        m = new maplibregl.Marker({ element: hutEl, anchor: "left", offset: [-6, 0] }).setLngLat(place.lngLat).addTo(map)
        hutRefs.current.set(h.name, m)
      }
      const el = m.getElement()
      const active = h.name === activeHut
      el.style.zIndex = active ? "2" : ""
      el.style.display = overlays.einsaetze || overlays.huetten ? "" : "none"
      el.querySelector<HTMLElement>("[data-dot]")!.className = `rounded-full ring-2 ring-white shadow transition-all ${active ? "size-4 outline-4 outline-offset-4 outline-white/70" : "size-3"} ${HUT_DOT[h.status]}`
      const label = el.querySelector<HTMLElement>("[data-label]")!
      label.className = `rounded-md px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap shadow-sm ${active ? `ml-2 ${labelClass(theme === "dark" ? "light" : "dark")}` : labelClass(theme)}`
      label.textContent = h.name
    }
  }, [huts, activeHut, overlays.einsaetze, overlays.huetten, theme, loaded])

  // Hinweis-Pins
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const ids = new Set(pins.map((p) => p.id))
    for (const [id, m] of pinRefs.current) if (!ids.has(id)) (m.remove(), pinRefs.current.delete(id))
    for (const p of pins) {
      if (pinRefs.current.has(p.id)) continue
      const el = pinMarker()
      el.querySelector<HTMLElement>("[data-label]")!.textContent = p.label
      el.classList.add("cursor-pointer")
      el.setAttribute("aria-label", `${p.label} anzeigen`)
      el.addEventListener("click", (e) => {
        e.stopPropagation()
        pinClickRef.current(p)
      })
      pinRefs.current.set(p.id, new maplibregl.Marker({ element: el, anchor: "bottom" }).setLngLat(p.lngLat).addTo(map))
    }
  }, [pins, loaded])

  // Ausgewählter Punkt
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (!selected) {
      selRef.current?.remove()
      selRef.current = null
      return
    }
    selRef.current ??= new maplibregl.Marker({ element: selectMarker() })
    selRef.current.setLngLat(selected).addTo(map)
  }, [selected, loaded])

  const crosshairRef = useRef(crosshair)
  crosshairRef.current = crosshair
  useEffect(() => {
    const c = mapRef.current?.getCanvas()
    if (c) c.style.cursor = crosshair ? "crosshair" : ""
  }, [crosshair])

  useEffect(() => {
    mapRef.current?.setPadding(padding)
  }, [padding])

  return (
    <div className="absolute inset-0">
      <div ref={hostRef} className="size-full" />
      <Tooltip open={hint !== null}>
        {hint && (
          <TooltipContent anchor={hint.anchor} className="pointer-events-none">
            {hint.text}
          </TooltipContent>
        )}
      </Tooltip>
    </div>
  )
})
