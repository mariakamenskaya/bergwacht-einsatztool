import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react"
import * as maplibregl from "maplibre-gl"
import type { Map as MlMap, StyleSpecification } from "maplibre-gl"
import "maplibre-gl/dist/maplibre-gl.css"
// MapLibre 6 sucht seinen Worker erst zur Laufzeit (new URL(…, import.meta.url)); den sieht der Bundler nicht.
// Deshalb den Worker hier ausdrücklich bündeln und MapLibre die URL geben – sonst fehlt er im Produktions-Build.
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url"
import type { LngLat } from "@/lib/geo"
import type { Hut } from "@/data/mission"
import { ONWARD, PLACES, ROUTE, ROUTE_VARIANTS, SEARCHED_AREAS, START } from "@/data/mission"

export type BaseLayer = "qgis" | "topo" | "otm" | "dop"
export type Overlays = { hillshade: boolean; route: boolean; huts: boolean; terrain: boolean }
export type Pin = { id: number; label: string; lngLat: LngLat }
export type ReachOverlay = { url: string; corners: [LngLat, LngLat, LngLat, LngLat]; origin: LngLat } | null

export type MapHandle = {
  flyTo: (p: LngLat, zoom?: number) => void
  zoomBy: (d: number) => void
  resetNorth: () => void
  setPitch: (pitch: number) => void
  rotateBy: (deg: number) => void
}

/** Quellenangaben je Grundkarte (Pflichtangabe, in der Karte hinter dem Info-Icon) */
export const ATTRIBUTION: Record<BaseLayer, string> = {
  qgis:
    "Eigene Karte (QGIS): © Bayerische Vermessungsverwaltung (CC BY 4.0) · © Land Salzburg, SAGIS (CC BY 4.0) · © OpenStreetMap-Mitwirkende (ODbL) · Außerhalb: © basemap.de / BKG · Gelände: AWS Terrain Tiles",
  topo: "© basemap.de / BKG · Gelände: AWS Terrain Tiles",
  otm: "© OpenTopoMap (CC-BY-SA) · © OpenStreetMap · Gelände: AWS Terrain Tiles",
  dop: "© Bayerische Vermessungsverwaltung (DOP40, CC BY 4.0) · Gelände: AWS Terrain Tiles",
}

type Props = {
  theme: "dark" | "light"
  base: BaseLayer
  overlays: Overlays
  huts: Hut[]
  /** hervorgehobene Hütte */
  activeHut: string | null
  pins: Pin[]
  selected: LngLat | null
  reach: ReachOverlay
  crosshair: boolean
  padding: { left: number; top: number; right: number; bottom: number }
  /** area = id eines abgesuchten Gebiets, falls dort geklickt wurde */
  onMapClick: (p: LngLat, area?: string) => void
  onStartClick: () => void
  onHutClick: (name: string) => void
  onView: (v: { bearing: number; pitch: number }) => void
}

const DEM = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
const BASEMAP = (v: "farbe" | "grau") =>
  `https://sgx.geodatenzentrum.de/wmts_basemapde/tile/1.0.0/de_basemapde_web_raster_${v}/default/GLOBAL_WEBMERCATOR/{z}/{y}/{x}.png`
/**
 * Eigene Karte, aus dem QGIS-Projekt „Bergrettung Berchtesgaden“ gerendert (public/karte, 1024-px-Kacheln, Zoom 9–14).
 * Namen und Gipfel liegen als eigene Ebene darüber, damit sie im Dunkelmodus hell dargestellt werden können.
 */
const QGIS = (part: "karte" | "namen") => new URL(`${import.meta.env.BASE_URL}karte/${part}/`, document.baseURI).href + "{z}/{x}/{y}.webp"
const QGIS_TILES = {
  tileSize: 512,
  minzoom: 9,
  maxzoom: 14,
  bounds: [12.7411, 47.4381, 13.1152, 47.6658] as [number, number, number, number],
}
/** Schwarze Schrift mit hellem Rand → helle Schrift mit dunklem Rand */
const namesPaint = (dark: boolean) => ({
  "raster-brightness-min": dark ? 1 : 0,
  "raster-brightness-max": dark ? 0 : 1,
  "raster-hue-rotate": dark ? 180 : 0,
})
const DOP =
  "https://geoservices.bayern.de/od/wms/dop/v1/dop40?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=by_dop40c&STYLES=&SRS=EPSG:3857&BBOX={bbox-epsg-3857}&WIDTH=512&HEIGHT=512&FORMAT=image/jpeg"

const line = (coords: LngLat[]) => ({
  type: "Feature" as const,
  properties: {},
  geometry: { type: "LineString" as const, coordinates: coords },
})
const lines = (ls: { coords: LngLat[] }[]) => ({ type: "FeatureCollection" as const, features: ls.map((l) => line(l.coords)) })
const areas = () => ({
  type: "FeatureCollection" as const,
  features: SEARCHED_AREAS.map((a) => ({
    type: "Feature" as const,
    properties: { id: a.id },
    geometry: { type: "Polygon" as const, coordinates: [[...a.coords, a.coords[0]]] },
  })),
})

// Sichtbarkeit von Anfang an richtig setzen: sonst liegen bis zum „load“-Ereignis alle Grundkarten
// übereinander (Luftbild oben) und es werden unnötig Luftbild-Kacheln geladen.
function buildStyle(theme: "dark" | "light", base: BaseLayer, overlays: Overlays): StyleSpecification {
  const v = (on: boolean) => ({ visibility: (on ? "visible" : "none") as "visible" | "none" })
  return {
    version: 8,
    sources: {
      topo: { type: "raster", tiles: [BASEMAP("farbe")], tileSize: 256, maxzoom: 18, attribution: "© basemap.de / BKG" },
      topoGray: { type: "raster", tiles: [BASEMAP("grau")], tileSize: 256, maxzoom: 18, attribution: "© basemap.de / BKG" },
      qgis: { type: "raster", tiles: [QGIS("karte")], ...QGIS_TILES },
      qgisNames: { type: "raster", tiles: [QGIS("namen")], ...QGIS_TILES },
      otm: {
        type: "raster",
        tiles: ["a", "b", "c"].map((s) => `https://${s}.tile.opentopomap.org/{z}/{x}/{y}.png`),
        tileSize: 256,
        maxzoom: 17,
        attribution: "© OpenTopoMap (CC-BY-SA) · © OpenStreetMap",
      },
      dop: {
        type: "raster",
        tiles: [DOP],
        tileSize: 512,
        attribution: "© Bayerische Vermessungsverwaltung (DOP40, CC BY 4.0)",
      },
      dem: { type: "raster-dem", tiles: [DEM], encoding: "terrarium", tileSize: 256, maxzoom: 15, attribution: "Gelände: AWS Terrain Tiles" },
      hill: { type: "raster-dem", tiles: [DEM], encoding: "terrarium", tileSize: 256, maxzoom: 15 },
      route: { type: "geojson", data: line(ROUTE) },
      bus: { type: "geojson", data: lines(ONWARD) },
      variants: { type: "geojson", data: lines(ROUTE_VARIANTS) },
      searched: { type: "geojson", data: areas() },
    },
    layers: [
      { id: "bg", type: "background", paint: { "background-color": "#0a0a0a" } },
      { id: "base-topo", type: "raster", source: "topo", layout: v((base === "topo" || base === "qgis") && theme === "light") },
      {
        id: "base-topo-dark",
        type: "raster",
        source: "topoGray",
        layout: v((base === "topo" || base === "qgis") && theme === "dark"),
        // Graustufen-Karte invertiert → ruhige Nachtkarte
        paint: { "raster-brightness-min": 0.84, "raster-brightness-max": 0.1, "raster-contrast": 0.05 },
      },
      // Deckt nur das Einsatzgebiet ab; außerhalb bleibt basemap.de darunter sichtbar
      { id: "base-qgis", type: "raster", source: "qgis", layout: v(base === "qgis"), paint: { "raster-brightness-max": theme === "dark" ? 0.42 : 1 } },
      { id: "base-otm", type: "raster", source: "otm", layout: v(base === "otm") },
      { id: "base-dop", type: "raster", source: "dop", layout: v(base === "dop") },
      {
        id: "hillshade",
        type: "hillshade",
        source: "hill",
        layout: v(overlays.hillshade),
        paint: { "hillshade-exaggeration": 0.45, "hillshade-shadow-color": "#1c2430", "hillshade-highlight-color": "#ffffff" },
      },
      { id: "base-qgis-names", type: "raster", source: "qgisNames", layout: v(base === "qgis"), paint: namesPaint(theme === "dark") },
      // Von der Polizei bereits abgesucht
      { id: "searched-fill", type: "fill", source: "searched", paint: { "fill-color": "#22c55e", "fill-opacity": 0.18 } },
      {
        id: "searched-line",
        type: "line",
        source: "searched",
        paint: { "line-color": "#22c55e", "line-width": 1.5, "line-dasharray": [2, 1.5] },
      },
      {
        id: "variants",
        type: "line",
        source: "variants",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#fafafa", "line-width": 1.75, "line-opacity": 0.75, "line-dasharray": [2, 2] },
      },
      {
        id: "bus",
        type: "line",
        source: "bus",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#d4d4d4", "line-width": 2.25, "line-dasharray": [1, 1.5] },
      },
      {
        id: "route-casing",
        type: "line",
        source: "route",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#0a0a0a", "line-width": 5, "line-opacity": 0.5 },
      },
      {
        id: "route",
        type: "line",
        source: "route",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#fafafa", "line-width": 2.5, "line-dasharray": [2, 1.5] },
      },
    ],
  }
}

/* ------------------------------------------------------------ Marker-DOM */

function startMarker() {
  const el = document.createElement("div")
  el.className = "flex flex-col items-center gap-1"
  el.innerHTML = `
    <div class="grid size-9 place-items-center rounded-[10px] bg-alarm text-white shadow-lg ring-2 ring-white/90">
      <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M8 9a2.5 2.5 0 1 1 0-5a2.5 2.5 0 0 1 0 5Zm0-4a1.5 1.5 0 1 0 0 3a1.5 1.5 0 0 0 0-3Z"/><path d="M8 15L3.78 10.03c-.02-.03-.17-.23-.17-.23A5.5 5.5 0 0 1 2.5 6.5a5.5 5.5 0 0 1 11 0a5.45 5.45 0 0 1-1.11 3.3s-.15.2-.17.22L8 15ZM4.41 9.2s.12.15.14.18L8 13.45l3.46-4.07c.02-.03.14-.18.14-.18A4.45 4.45 0 0 0 12.5 6.5a4.5 4.5 0 0 0-9 0a4.45 4.45 0 0 0 .91 2.7Z"/></svg>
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

const labelClass = (theme: "dark" | "light") =>
  theme === "dark" ? "bg-[#171717]/90 text-[#fafafa]" : "bg-white/90 text-[#0a0a0a]"

maplibregl.setWorkerUrl(workerUrl)

/** Ausschnitt beim Öffnen */
const OVERVIEW: [LngLat, LngLat] = [
  [12.858, 47.538],
  [13.012, 47.632],
]

/* ------------------------------------------------------------ Component */

export const MapCanvas = forwardRef<MapHandle, Props>(function MapCanvas(props, ref) {
  const { theme, base, overlays, huts, activeHut, pins, selected, reach, crosshair, padding, onMapClick, onStartClick, onHutClick, onView } = props
  const hostRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MlMap | null>(null)
  const [loaded, setLoaded] = useState(false)
  /** Gelände nur in der geneigten Ansicht: in der Draufsicht würde es die Beschriftungen verzerren */
  const [tilted, setTilted] = useState(false)
  const movedRef = useRef(false)
  const clickRef = useRef(onMapClick)
  const viewRef = useRef(onView)
  clickRef.current = onMapClick
  viewRef.current = onView
  const startClickRef = useRef(onStartClick)
  const hutClickRef = useRef(onHutClick)
  startClickRef.current = onStartClick
  hutClickRef.current = onHutClick

  const startRef = useRef<maplibregl.Marker | null>(null)
  const hutRefs = useRef(new Map<string, maplibregl.Marker>())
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

  // Karte einmalig aufbauen
  useEffect(() => {
    const map = new maplibregl.Map({
      container: hostRef.current!,
      style: buildStyle(theme, base, overlays),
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
    map.on("load", () => {
      map.setSky({ "sky-color": "#0a0a0a", "horizon-color": "#1c1d20", "fog-color": "#0a0a0a", "sky-horizon-blend": 0.6, "horizon-fog-blend": 0.6, "fog-ground-blend": 0.2 })
      setLoaded(true)
    })
    map.on("click", (e) => {
      const hit = map.getLayer("searched-fill") ? map.queryRenderedFeatures(e.point, { layers: ["searched-fill"] })[0] : undefined
      clickRef.current([e.lngLat.lng, e.lngLat.lat], hit?.properties?.id as string | undefined)
    })
    map.on("mousemove", "searched-fill", () => (map.getCanvas().style.cursor = "pointer"))
    map.on("mouseleave", "searched-fill", () => (map.getCanvas().style.cursor = ""))
    const emit = () => {
      viewRef.current({ bearing: map.getBearing(), pitch: map.getPitch() })
      setTilted(map.getPitch() > 5)
    }
    map.on("move", emit)
    // 2D bleibt immer genordet (der Norden-Button ist dort deaktiviert)
    map.on("rotateend", () => {
      if (map.getPitch() <= 5 && Math.abs(map.getBearing()) > 0.1) map.easeTo({ bearing: 0, pitch: 0, duration: 300 })
    })
    emit()

    const startEl = startMarker()
    startEl.title = `${START.name} – Startpunkt (letzter bekannter Ort)`
    startEl.style.cursor = "pointer"
    startEl.addEventListener("click", (e) => {
      e.stopPropagation()
      startClickRef.current()
    })
    startRef.current = new maplibregl.Marker({ element: startEl, anchor: "bottom" }).setLngLat(START.lngLat).addTo(map)

    return () => {
      map.remove()
      mapRef.current = null
      hutRefs.current.clear()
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
    vis("base-topo", (base === "topo" || base === "qgis") && theme === "light")
    vis("base-topo-dark", (base === "topo" || base === "qgis") && theme === "dark")
    vis("base-qgis", base === "qgis")
    vis("base-qgis-names", base === "qgis")
    for (const [k, value] of Object.entries(namesPaint(theme === "dark")))
      map.setPaintProperty("base-qgis-names", k as keyof ReturnType<typeof namesPaint>, value)
    vis("base-otm", base === "otm")
    vis("base-dop", base === "dop")
    vis("hillshade", overlays.hillshade)
    vis("route", overlays.route)
    vis("route-casing", overlays.route)
    vis("bus", overlays.route)
    vis("variants", overlays.route)
    const dark = theme === "dark"
    map.setPaintProperty("base-qgis", "raster-brightness-max", dark ? 0.42 : 1)
    map.setPaintProperty("base-qgis", "raster-saturation", dark ? -0.3 : 0)
    map.setPaintProperty("base-otm", "raster-brightness-max", dark ? 0.62 : 1)
    map.setPaintProperty("base-otm", "raster-saturation", dark ? -0.35 : 0)
    map.setPaintProperty("base-dop", "raster-brightness-max", dark ? 0.78 : 1)
    map.setPaintProperty("hillshade", "hillshade-exaggeration", base === "dop" || base === "qgis" ? 0.15 : dark ? 0.75 : 0.4)
    map.setPaintProperty("hillshade", "hillshade-highlight-color", dark ? "rgba(255,255,255,0.32)" : "#ffffff")
    map.setPaintProperty("hillshade", "hillshade-shadow-color", dark ? "#000000" : "#1c2430")
    map.setPaintProperty("route", "line-color", dark ? "#fafafa" : "#171717")
    map.setPaintProperty("variants", "line-color", dark ? "#fafafa" : "#171717")
    map.setPaintProperty("bus", "line-color", dark ? "#d4d4d4" : "#404040")
    map.setPaintProperty("searched-fill", "fill-color", dark ? "#22c55e" : "#00a300")
    map.setPaintProperty("searched-line", "line-color", dark ? "#22c55e" : "#00a300")
    map.setPaintProperty("route-casing", "line-color", dark ? "#0a0a0a" : "#ffffff")
    map.setPaintProperty("route-casing", "line-opacity", dark ? 0.55 : 0.85)
    map.setPaintProperty("bg", "background-color", dark ? "#0a0a0a" : "#e5e7eb")
    map.setSky(
      dark
        ? { "sky-color": "#0a0a0a", "horizon-color": "#1c1d20", "fog-color": "#0a0a0a", "sky-horizon-blend": 0.6, "horizon-fog-blend": 0.6, "fog-ground-blend": 0.2 }
        : { "sky-color": "#dfe6ee", "horizon-color": "#f4f5f7", "fog-color": "#eef0f3", "sky-horizon-blend": 0.6, "horizon-fog-blend": 0.6, "fog-ground-blend": 0.2 },
    )
  }, [loaded, theme, base, overlays])

  useEffect(() => {
    if (loaded) mapRef.current?.setTerrain(overlays.terrain && tilted ? { source: "dem", exaggeration: 1.2 } : null)
  }, [loaded, tilted, overlays.terrain])

  // Startpunkt-Label
  useEffect(() => {
    const el = startRef.current?.getElement().querySelector<HTMLElement>("[data-label]")
    if (el) {
      el.className = `rounded-md px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap shadow-sm ${labelClass(theme)}`
      el.textContent = "Startpunkt · Hbf"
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
        hutEl.style.cursor = "pointer"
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
      el.style.display = overlays.huts ? "" : "none"
      el.title = `${h.name} · ${h.status === "offen" ? "noch offen (nicht erreicht)" : "erreicht, kein Hinweis"}`
      el.querySelector<HTMLElement>("[data-dot]")!.className = `rounded-full ring-2 ring-white shadow transition-all ${active ? "size-4 outline-4 outline-offset-4 outline-white/70" : "size-3"} ${HUT_DOT[h.status]}`
      const label = el.querySelector<HTMLElement>("[data-label]")!
      label.className = `rounded-md px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap shadow-sm ${active ? `ml-2 ${labelClass(theme === "dark" ? "light" : "dark")}` : labelClass(theme)}`
      label.textContent = h.name
    }
  }, [huts, activeHut, overlays.huts, theme, loaded])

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

  // Erreichbarkeit
  useEffect(() => {
    const map = mapRef.current
    if (!map || !loaded) return
    if (map.getLayer("reach")) map.removeLayer("reach")
    if (map.getSource("reach")) map.removeSource("reach")
    if (!reach) return
    map.addSource("reach", { type: "image", url: reach.url, coordinates: reach.corners })
    map.addLayer(
      { id: "reach", type: "raster", source: "reach", paint: { "raster-opacity": 0.9, "raster-resampling": "nearest", "raster-fade-duration": 0 } },
      "bus",
    )
  }, [reach, loaded])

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
    </div>
  )
})
