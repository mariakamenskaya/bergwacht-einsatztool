import type { LayerSpecification, SourceSpecification } from "maplibre-gl"
import { karteBounds as bounds, karteUrl as url } from "@/components/map/qgis-style"

/**
 * Zuschaltbare Ebenen aus dem QGIS-Projekt (public/karte/ebenen, public/karte/punkte.geojson).
 * Formen, Farben und Strichstärken wie in QGIS (1 mm = 3,78 px); „Befahrbarkeiten“, „Fahrradwege“ und „Klettern“
 * haben dort keine eigene Ebene und sind aus „Straßen & Wege (alle, OSM)“ abgeleitet.
 * Nicht aus QGIS: Skipisten und Materialseilbahnen (OpenStreetMap, Stand 23.12.2026) und Regenradar (live vom Deutschen Wetterdienst).
 */
export type OverlayKey =
  | "einsaetze" | "alarme" | "befahrbar" | "standorte" | "wetter"
  | "aed" | "stuetzpunkte" | "rad" | "huetten" | "klettern" | "landeplaetze" | "treffpunkte" | "wanderwege" | "pisten" | "radar" | "seilbahnen"
  | WinterKey
export type Overlays = Record<OverlayKey, boolean>

/** Nur in der Winteransicht, aus der QGIS-Gruppe „Winter – Lawinen“ (public/karte/winter.geojson, winterwege.geojson, schneetage.png).
 * „steil“ ist aus den Höhendaten (DGM, 10 m) berechnet, public/karte/hang */
export type WinterKey = "steil" | "lawinen" | "warnregionen" | "winterwege" | "winterraum" | "schneetage"

type OverlayDef = { key?: OverlayKey; label: string }

export const PRIORITY_OVERLAYS: OverlayDef[] = [
  { key: "einsaetze", label: "Aktive Einsätze" },
  { key: "alarme", label: "Alarme" },
  { key: "befahrbar", label: "Befahrbarkeiten" },
  { key: "standorte", label: "Retter-Standorte" },
  { key: "wetter", label: "Wetterstationen" },
]

export const WINTER_OVERLAYS: { key: WinterKey; label: string }[] = [
  { key: "lawinen", label: "Lawinenstriche" },
  { key: "steil", label: "Hänge über 30°" },
  { key: "warnregionen", label: "Lawinen-Warnregionen" },
  { key: "winterwege", label: "Winterzustiege" },
  { key: "winterraum", label: "Winterräume & Biwaks" },
  { key: "schneetage", label: "Schneetage pro Jahr" },
]

/** Flächige Winterebenen, sie liegen unter den Namen */
export const WINTER_AREAS: OverlayKey[] = ["schneetage", "steil"]

/** Hangneigung in Klassen wie auf amtlichen Skitourenkarten */
export const SLOPE_CLASSES = [
  { label: "30–35°", color: "#ffdd00" },
  { label: "35–40°", color: "#ff8c00" },
  { label: "40–45°", color: "#e2231a" },
  { label: "über 45°", color: "#8c3cbe" },
]

export type Season = "sommer" | "winter"
/** November bis April gilt als Winter */
export const seasonOf = (d: Date): Season => (d.getMonth() >= 10 || d.getMonth() <= 3 ? "winter" : "sommer")
/** Im Sommer sind die Winterebenen immer aus, ihre Auswahl bleibt für den nächsten Wechsel gemerkt */
export const visibleOverlays = (o: Overlays, season: Season): Overlays =>
  season === "winter" ? o : { ...o, ...Object.fromEntries(WINTER_OVERLAYS.map(({ key }) => [key, false])) }

/** Ohne key: interne Daten der Bergwacht bzw. des Nationalparks, keine offene Quelle gefunden */
export const MORE_OVERLAYS: OverlayDef[] = (
  [
    { key: "stuetzpunkte", label: "BW Stützpunkte" },
    { key: "landeplaetze", label: "Landeplätze" },
    { key: "treffpunkte", label: "Rettungstreffpunkt" },
    { key: "aed", label: "AED" },
    { key: "klettern", label: "Klettern" },
    { key: "huetten", label: "Hütten" },
    { key: "wanderwege", label: "Wanderwege" },
    { key: "rad", label: "Fahrradwege" },
    { key: "pisten", label: "Skipisten" },
    { key: "radar", label: "Regenradar" },
    { label: "Rettungswegekonzept Nationalpark" },
    { label: "HSB Wege" },
    { key: "seilbahnen", label: "HSB-EA-Seilbahn" },
    { label: "HSB-EA-Transport" },
    { label: "HSB-EA-Sonstige" },
    { label: "Einsatzorte" },
    { label: "Evakuierung Watzmannhaus" },
    { label: "Bereitschaftsgrenzen" },
  ] satisfies OverlayDef[] as OverlayDef[]
).sort((a, b) => a.label.localeCompare(b.label, "de"))

export const DEFAULT_OVERLAYS: Overlays = {
  einsaetze: true, alarme: true, befahrbar: false, standorte: false, wetter: false,
  aed: false, stuetzpunkte: false, rad: false, huetten: false, klettern: false, landeplaetze: false, treffpunkte: false, wanderwege: false, pisten: false, radar: false, seilbahnen: false,
  steil: false, lawinen: false, warnregionen: false, winterwege: false, winterraum: false, schneetage: false,
}

const RADAR =
  "https://maps.dwd.de/geoserver/dwd/wms?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=dwd:Niederschlagsradar&STYLES=&SRS=EPSG:3857&BBOX={bbox-epsg-3857}&WIDTH=512&HEIGHT=512&FORMAT=image/png&TRANSPARENT=true"

/** Quellen der zuschaltbaren Ebenen (ergänzt die Angaben zur Grundkarte) */
export const overlayAttribution = (o: Overlays) =>
  [
    MORE_OVERLAYS.concat(PRIORITY_OVERLAYS).some(({ key }) => key && o[key] && OSM_KEYS.includes(key)) && "Ebenen: © OpenStreetMap-Mitwirkende (ODbL)",
    o.wanderwege && "Wanderwege: © Bayerische Vermessungsverwaltung (CC BY 4.0)",
    o.lawinen && "Lawinenstriche: © Bayerisches Landesamt für Umwelt",
    o.steil && "Hangneigung: berechnet aus © Bayerische Vermessungsverwaltung und © Land Salzburg, SAGIS (CC BY 4.0)",
    o.warnregionen && "Warnregionen: EAWS",
    o.schneetage && "Schneetage: Deutscher Wetterdienst, Mittel 1991–2020",
    o.radar && "Regenradar: Deutscher Wetterdienst, aktueller Stand",
  ]
    .filter(Boolean)
    .map((t) => `. ${t}`)
    .join("")
const OSM_KEYS: OverlayKey[] = ["befahrbar", "aed", "stuetzpunkte", "rad", "huetten", "klettern", "landeplaetze", "treffpunkte", "wanderwege", "pisten", "seilbahnen", "winterwege", "winterraum"]

export const overlaySources = (): Record<string, SourceSpecification> => ({
  ebenen: { type: "vector", tiles: [url("ebenen/{z}/{x}/{y}.pbf")], minzoom: 10, maxzoom: 14, bounds },
  punkte: { type: "geojson", data: url("punkte.geojson") },
  pisten: { type: "geojson", data: url("pisten.geojson") },
  seilbahnen: { type: "geojson", data: url("seilbahnen.geojson") },
  winter: { type: "geojson", data: url("winter.geojson") },
  winterwege: { type: "geojson", data: url("winterwege.geojson") },
  hang: { type: "raster", tiles: [url("hang/{z}/{x}/{y}.webp")], tileSize: 512, minzoom: 10, maxzoom: 14, bounds },
  schneetage: {
    type: "image",
    url: url("schneetage.png"),
    coordinates: [[12.723086, 47.677946], [13.134066, 47.677946], [13.134066, 47.427855], [12.723086, 47.427855]],
  },
  radar: { type: "raster", tiles: [RADAR], tileSize: 512, maxzoom: 10 },
})

/* ---------------------------------------------------------- Punktsymbole */

type Shape = "circle" | "square" | "diamond" | "triangle" | "hexagon"
const SYMBOLS: Record<string, { shape: Shape; color: string; mm: number }> = {
  aed: { shape: "circle", color: "#1a9641", mm: 2.2 },
  landeplatz: { shape: "diamond", color: "#e6007e", mm: 3.2 },
  treffpunkt: { shape: "triangle", color: "#fdae61", mm: 2.6 },
  wache: { shape: "hexagon", color: "#d7191c", mm: 5 },
  huette: { shape: "square", color: "#8c510a", mm: 2.4 },
  winterraum: { shape: "circle", color: "#08306b", mm: 2.6 },
}
const CORNERS: Record<Exclude<Shape, "circle">, { n: number; turn: number; r: number }> = {
  square: { n: 4, turn: Math.PI / 4, r: Math.SQRT1_2 },
  diamond: { n: 4, turn: 0, r: 0.5 },
  triangle: { n: 3, turn: 0, r: 0.58 },
  hexagon: { n: 6, turn: 0, r: 0.5 },
}
const RATIO = 3

export const SYMBOL_IDS = Object.keys(SYMBOLS).map((k) => `sym-${k}`)

/** Zeichnet ein QGIS-Symbol (Form mit weißem Rand 0,3 mm) als Kartenbild */
export function symbolImage(id: string): { image: ImageData; pixelRatio: number } | null {
  const s = SYMBOLS[id.replace("sym-", "")]
  if (!s) return null
  // Etwas größer als auf dem Papierplan, damit die Punkte am Bildschirm treffbar bleiben
  const size = s.mm * 3.78 * 1.25 * RATIO
  const box = Math.ceil(size * 1.3 + 4 * RATIO)
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = box
  const g = canvas.getContext("2d")!
  g.beginPath()
  if (s.shape === "circle") g.arc(box / 2, box / 2, size / 2, 0, Math.PI * 2)
  else {
    const { n, turn, r } = CORNERS[s.shape]
    for (let i = 0; i < n; i++) {
      const a = turn - Math.PI / 2 + (i * 2 * Math.PI) / n
      g.lineTo(box / 2 + Math.cos(a) * size * r, box / 2 + Math.sin(a) * size * r)
    }
    g.closePath()
  }
  g.lineJoin = "round"
  g.lineWidth = 2.4 * RATIO
  g.strokeStyle = "#ffffff"
  g.stroke()
  g.fillStyle = s.color
  g.fill()
  return { image: g.getImageData(0, 0, box, box), pixelRatio: RATIO }
}

/* --------------------------------------------------------------- Ebenen */

/** SAC-Skala: Farbe hell/dunkel, Breite, Strichelung */
const SAC: Record<string, { label: string; light: string; dark: string; width: number; dash?: number[] }> = {
  strolling: { label: "T0 Spazierweg", light: "#9ecae1", dark: "#9ecae1", width: 1.5 },
  hiking: { label: "T1 Wandern", light: "#f2c200", dark: "#f2c200", width: 2.3 },
  mountain_hiking: { label: "T2 Bergwandern", light: "#e07b00", dark: "#e07b00", width: 2.6 },
  demanding_mountain_hiking: { label: "T3 anspruchsvolles Bergwandern", light: "#d7301f", dark: "#e5503f", width: 3 },
  alpine_hiking: { label: "T4 Alpinwandern", light: "#8c2d04", dark: "#c8683c", width: 3, dash: [4, 2] },
  demanding_alpine_hiking: { label: "T5 anspruchsvolles Alpinwandern", light: "#5a1a7a", dark: "#a970c9", width: 3, dash: [4, 2] },
  difficult_alpine_hiking: { label: "T6 schwieriges Alpinwandern", light: "#000000", dark: "#fafafa", width: 3, dash: [1, 2] },
}

const DRIVE: Record<string, { label: string; color: string }> = {
  "3": { label: "Bedingt befahrbar: nur Geländewagen mit Allrad", color: "#ef4444" },
  "2": { label: "Befahrbar: Geländewagen mit Allrad", color: "#f59e0b" },
  "1": { label: "Befahrbar: alle Fahrzeuge", color: "#3b82f6" },
}

/** Pisten: übliche Farben nach Schwierigkeit */
const PISTE: Record<string, { label: string; light: string; dark: string }> = {
  easy: { label: "leicht", light: "#1d4ed8", dark: "#60a5fa" },
  intermediate: { label: "mittel", light: "#dc2626", dark: "#f87171" },
  advanced: { label: "schwer", light: "#171717", dark: "#fafafa" },
  freeride: { label: "Freeride", light: "#ea580c", dark: "#fb923c" },
}

/** Winterzustiege: Blautöne nach SAC-Skala wie in QGIS, dunkel aufgehellt */
const WINTER_PATH: Record<string, { light: string; dark: string; width: number; dash?: number[] }> = {
  hiking: { light: "#6ba7cc", dark: "#9ecae1", width: 1.5 },
  mountain_hiking: { light: "#4292c6", dark: "#7dbbe0", width: 1.9 },
  demanding_mountain_hiking: { light: "#2171b5", dark: "#5aa5dc", width: 2.3 },
  alpine_hiking: { light: "#08519c", dark: "#5aa5dc", width: 2.3, dash: [4, 2] },
  demanding_alpine_hiking: { light: "#08306b", dark: "#8fb0ff", width: 2.3, dash: [4, 2] },
  difficult_alpine_hiking: { light: "#000000", dark: "#fafafa", width: 2.3, dash: [1, 2] },
}

/** Lawinenstriche aus dem Kataster: überwacht (Lawinenkommission) und nicht überwacht */
const AVALANCHE = { u: { fill: "#d7b11f", light: "#7f6100", dark: "#f0cf4a" }, n: { fill: "#fc8d59", light: "#b30000", dark: "#ff9d6e" } }

export function overlayLayers(dark: boolean): Partial<Record<OverlayKey, LayerSpecification[]>> {
  const round = { "line-cap": "round", "line-join": "round" } as const
  const path = (id: string, layer: string, color: string, width: number, dash?: number[], k?: string): LayerSpecification => ({
    id, type: "line", source: "ebenen", "source-layer": layer,
    ...(k ? { filter: ["==", ["get", "k"], k] as const } : {}),
    layout: dash ? { "line-join": "round" } : round,
    paint: {
      "line-color": color,
      "line-width": ["interpolate", ["linear"], ["zoom"], 10, width * 0.5, 14, width, 17, width * 1.6],
      ...(dash ? { "line-dasharray": dash } : {}),
    },
  }) as LayerSpecification
  const points = (id: string, art: string, color: string, size: number, labelZoom: number): LayerSpecification => ({
    id, type: "symbol", source: "punkte",
    // Kührointalm ist schon als Hütte des Einsatzes markiert
    filter: ["all", ["==", ["get", "art"], art], ["!=", ["get", "name"], "Kührointalm"]],
    layout: {
      "icon-image": `sym-${art}`,
      "icon-allow-overlap": true,
      "text-field": ["step", ["zoom"], "", labelZoom, ["get", "name"]],
      "text-font": ["Inter Variable SemiBold", "Inter Variable"],
      "text-size": size,
      "text-variable-anchor": ["left", "right", "top", "bottom"],
      "text-radial-offset": 0.9,
      "text-optional": true,
    },
    paint: { "text-color": color, "text-halo-color": dark ? "#0a0a0a" : "#fafafa", "text-halo-width": 1.5 },
  })
  const rescue = dark ? "#ff8080" : "#c81e1e"

  const byKind = (pick: (a: (typeof AVALANCHE)["u"]) => string) => ["match", ["get", "k"], "n", pick(AVALANCHE.n), pick(AVALANCHE.u)] as unknown as string

  return {
    schneetage: [{ id: "ov-schneetage", type: "raster", source: "schneetage", paint: { "raster-opacity": dark ? 0.45 : 0.7, "raster-fade-duration": 0 } }],
    steil: [{ id: "ov-steil", type: "raster", source: "hang", paint: { "raster-opacity": dark ? 0.5 : 0.55, "raster-fade-duration": 0 } }],
    lawinen: [
      { id: "ov-lawine", type: "fill", source: "winter", filter: ["==", ["get", "art"], "lawine"], paint: { "fill-color": byKind((a) => a.fill), "fill-opacity": 0.5 } },
      {
        id: "ov-lawine-rand", type: "line", source: "winter", filter: ["==", ["get", "art"], "lawine"], layout: round,
        paint: { "line-color": byKind((a) => (dark ? a.dark : a.light)), "line-width": 1 },
      },
    ],
    warnregionen: [
      {
        id: "ov-warnregion", type: "line", source: "winter", filter: ["==", ["get", "art"], "region"], layout: round,
        paint: { "line-color": "#f76112", "line-width": 2.3 },
      },
    ],
    winterwege: Object.entries(WINTER_PATH).map(([k, s]) => ({
      id: `ov-winterweg-${k}`, type: "line", source: "winterwege", filter: ["==", ["get", "k"], k],
      layout: s.dash ? { "line-join": "round" } : round,
      paint: {
        "line-color": dark ? s.dark : s.light,
        "line-width": ["interpolate", ["linear"], ["zoom"], 10, s.width * 0.5, 14, s.width, 17, s.width * 1.6],
        ...(s.dash ? { "line-dasharray": s.dash } : {}),
      },
    }) as LayerSpecification),
    winterraum: [{ ...points("ov-winterraum", "winterraum", dark ? "#9ecae1" : "#08306b", 11, 11), source: "winter" } as LayerSpecification],
    radar: [{ id: "ov-radar", type: "raster", source: "radar", paint: { "raster-opacity": 0.6, "raster-fade-duration": 0 } }],
    // Annahme: „HSB-EA-Seilbahn“ meint die Materialseilbahnen, die Abkürzung ist noch nicht geklärt
    seilbahnen: [
      {
        id: "ov-seilbahn", type: "line", source: "seilbahnen", layout: round,
        paint: { "line-color": dark ? "#c084fc" : "#7e22ce", "line-width": ["interpolate", ["linear"], ["zoom"], 10, 2, 14, 3.5, 17, 6] },
      },
    ],
    pisten: [
      {
        id: "ov-piste", type: "line", source: "pisten", layout: round,
        paint: {
          "line-color": ["match", ["get", "k"], ...Object.entries(PISTE).flatMap(([k, p]) => [k, dark ? p.dark : p.light]), "#737373"] as unknown as string,
          "line-width": ["interpolate", ["linear"], ["zoom"], 10, 1.5, 14, 4, 17, 8],
          "line-opacity": 0.85,
        },
      },
    ],
    befahrbar: Object.entries(DRIVE).map(([k, d]) => path(`ov-befahrbar-${k}`, "befahrbar", d.color, k === "1" ? 2.4 : 2, undefined, k)),
    wanderwege: [
      path("ov-ort", "ort", "#de77ae", 1.5),
      path("ov-bvv", "bvv", dark ? "#e0559f" : "#c51b7d", 1.9),
      path("ov-fern", "fern", dark ? "#a45fb3" : "#762a83", 3),
      ...Object.entries(SAC).map(([k, s]) => path(`ov-sac-${k}`, "sac", dark ? s.dark : s.light, s.width, s.dash, k)),
    ],
    rad: [path("ov-rad", "rad", "#06b6d4", 2.6)],
    klettern: [path("ov-klettern", "klettern", dark ? "#fafafa" : "#171717", 2.6, [1, 1])],
    huetten: [points("ov-huette", "huette", dark ? "#d9a566" : "#5a3505", 11, 11)],
    treffpunkte: [points("ov-treffpunkt", "treffpunkt", rescue, 12, 12)],
    aed: [points("ov-aed", "aed", rescue, 12, 14)],
    landeplaetze: [points("ov-landeplatz", "landeplatz", rescue, 12, 12.5)],
    stuetzpunkte: [points("ov-wache", "wache", rescue, 12, 11)],
  }
}

export const OVERLAY_LAYER_IDS = Object.values(overlayLayers(false)).flatMap((ls) => ls.map((l) => l.id))

/** Text für den Tooltip beim Überfahren */
export function overlayHint(layerId: string, p: Record<string, unknown>): string {
  const name = String(p.name ?? "")
  const k = String(p.k ?? "")
  const join = (...parts: string[]) => parts.filter(Boolean).join(", ")
  if (layerId.startsWith("ov-befahrbar")) return join(DRIVE[k]?.label ?? "", name)
  if (layerId.startsWith("ov-sac")) return join(SAC[k]?.label ?? "", name)
  if (layerId.startsWith("ov-winterweg")) return join("Winterzustieg", name, (SAC[k]?.label ?? "").split(" ")[0])
  switch (layerId) {
    case "ov-lawine": return join(`Lawinenstrich: ${name || "ohne Namen"}`, k === "u" ? "überwacht" : "nicht überwacht", String(p.h ?? ""))
    case "ov-warnregion": return `Grenze der Lawinen-Warnregion ${name}`
    case "ov-winterraum": return join(k === "biwak" ? "Biwak" : "Hütte mit Winterraum", name, p.ele ? `${p.ele} m` : "")
    case "ov-ort": return join("Örtlicher Wanderweg", name)
    case "ov-bvv": return join("Wanderweg", name)
    case "ov-fern": return join("Fernwanderweg", name)
    case "ov-seilbahn": return join("Materialseilbahn", name.replace(/^Materialseilbahn |[–-]Materialseilbahn$/g, ""))
    case "ov-piste": return join("Skipiste", name, PISTE[k]?.label ?? "")
    case "ov-rad": return join("Fahrradweg", name)
    case "ov-klettern": return join("Klettersteig", name, k === "-" ? "" : `Schwierigkeit ${k}`)
    case "ov-huette": return join("Hütte", name)
    case "ov-treffpunkt": return join("Rettungstreffpunkt", name)
    case "ov-aed": return join("Defibrillator (AED)", name)
    case "ov-landeplatz": return join("Hubschrauber-Landeplatz", name)
    default: return name
  }
}
