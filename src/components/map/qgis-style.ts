import type { LayerSpecification, SourceSpecification } from "maplibre-gl"

/**
 * Eigene Karte aus dem QGIS-Projekt „Bergrettung Berchtesgaden“ (public/karte).
 * Flächen, Linien und Namen sind Vektoren und damit in jeder Zoomstufe scharf; nur die Schummerung ist ein Bild
 * (schwarz mit Transparenz, entspricht dem Mischmodus „Multiplizieren“ in QGIS).
 * Farben, Strichstärken und Maßstabsgrenzen sind aus dem Projekt übernommen (1 mm = 3,78 px, 1 pt = 1,33 px).
 * Nach Norden um 5 km erweitert (Lattengebirge), aus denselben Quellen: DGM1 und ALKIS Bayern, OpenStreetMap (01.01.2027).
 */
export const karteUrl = (path: string) => new URL(`${import.meta.env.BASE_URL}karte/`, document.baseURI).href + path
export const karteBounds: [number, number, number, number] = [12.7410, 47.4381, 13.1152, 47.7107]

const url = karteUrl
const bounds = karteBounds

export const qgisSources = (): Record<string, SourceSpecification> => ({
  qgisVector: { type: "vector", tiles: [url("vektor/{z}/{x}/{y}.pbf")], minzoom: 9, maxzoom: 14, bounds },
  qgisRelief: { type: "raster", tiles: [url("relief/{z}/{x}/{y}.webp")], tileSize: 512, minzoom: 9, maxzoom: 14, bounds },
  qgisHoehen: { type: "vector", tiles: [url("hoehen/{z}/{x}/{y}.pbf")], minzoom: 11, maxzoom: 14, bounds },
  qgisNames: { type: "geojson", data: url("namen.geojson") },
  // Nur bis Stufe 12: feiner sind die freien Höhendaten uneinheitlich (Österreich genau, Bayern grob mit Stufen)
  qgisRand: { type: "raster", tiles: ["kartenrand://{z}/{x}/{y}"], tileSize: 256, minzoom: 7, maxzoom: 12 },
})

/** Dunkelmodus: gleiche Farbe, etwas entsättigt und abgedunkelt */
const tone = (dark: boolean) => (hex: string) => {
  if (!dark) return hex
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const mean = (c[0] + c[1] + c[2]) / 3
  return `rgb(${c.map((v) => Math.round((v + (mean - v) * 0.3) * 0.42)).join(",")})`
}

const REGULAR = ["Inter Variable"]
const BOLD = ["Inter Variable SemiBold", "Inter Variable"]
const ITALIC = ["Inter Variable Italic", "Inter Variable"]

/** Gipfel und Orte in vier Stufen, je nach Maßstab (1:150.000, 1:60.000, 1:30.000, 1:15.000) */
const LEVELS = [
  { r: 1, minzoom: 10.9, size: 11.3 },
  { r: 2, minzoom: 12.3, size: 10.5 },
  { r: 3, minzoom: 13.3, size: 10.5 },
  { r: 4, minzoom: 14.3, size: 10.5 },
]

/** Höhenlinien gehören nur zur Grundkarte „Einsatzkarte mit Höhenlinien“ */
export const isContour = (id: string) => id.startsWith("qgis-hoehe-")

/** Flächenfarben: im Winter verschneit, also kühler und heller, Wald und Wasser treten zurück */
const GROUND = {
  sommer: { land: "#f3f2ec", forest: "#a2c09d", forestLight: "#bcd4b8", water: "#a6cee3", shore: "#4a90c8" },
  winter: { land: "#f8fbff", forest: "#a9bdc2", forestLight: "#c3d2d8", water: "#9cc3dd", shore: "#4a86b4" },
}

export function qgisLayers(dark: boolean, winter: boolean): { base: LayerSpecification[]; names: LayerSpecification[] } {
  const c = tone(dark)
  const g = GROUND[winter ? "winter" : "sommer"]
  // Dunkel: Schnee heller als der Sommerboden, damit sich die Ansichten klar unterscheiden
  const snow = winter && dark ? "#7c8896" : c(g.land)
  const halo = (light: string) => (dark ? "#0a0a0a" : light)
  const vector = { source: "qgisVector" } as const
  const round = { "line-cap": "round", "line-join": "round" } as const
  const border = (level: string, width: number, glow: number, dash: number[], opacity: number): LayerSpecification[] => [
    {
      ...vector, id: `qgis-grenze-${level}-saum`, type: "line", "source-layer": "grenzen", filter: ["==", ["get", "k"], level],
      paint: { "line-color": "#c0399a", "line-width": glow, "line-opacity": 0.13 },
    },
    {
      ...vector, id: `qgis-grenze-${level}`, type: "line", "source-layer": "grenzen", filter: ["==", ["get", "k"], level],
      paint: { "line-color": "#c0399a", "line-width": width, "line-opacity": opacity, "line-dasharray": dash },
    },
  ]

  return {
    base: [
      { id: "qgis-gebiet", type: "fill", source: "qgisNames", filter: ["==", ["get", "art"], "gebiet"], paint: { "fill-color": snow } },
      {
        ...vector, id: "qgis-wald", type: "fill", "source-layer": "wald",
        paint: {
          "fill-color": ["match", ["get", "k"], "162,192,157", c(g.forest), c(g.forestLight)],
          "fill-opacity": 0.7,
          "fill-antialias": false,
        },
      },
      // Höhenlinien alle 20 m, wie in QGIS einheitlich #0c2035, 0,26 mm, 65 % Deckkraft; herausgezoomt nur die 100er, dünner
      {
        id: "qgis-hoehe-20", type: "line", source: "qgisHoehen", "source-layer": "h20", minzoom: 13,
        paint: {
          "line-color": dark ? "#a9bccf" : "#0c2035",
          "line-width": ["interpolate", ["linear"], ["zoom"], 13, 0.5, 14.5, 0.98],
          "line-opacity": ["interpolate", ["linear"], ["zoom"], 13, dark ? 0.25 : 0.35, 14.5, dark ? 0.5 : 0.65],
        },
      },
      {
        id: "qgis-hoehe-100", type: "line", source: "qgisHoehen", "source-layer": "h100", minzoom: 11,
        paint: {
          "line-color": dark ? "#a9bccf" : "#0c2035",
          "line-width": ["interpolate", ["linear"], ["zoom"], 11, 0.4, 13, 0.98],
          "line-opacity": ["interpolate", ["linear"], ["zoom"], 11, dark ? 0.25 : 0.35, 13.5, dark ? 0.5 : 0.65],
        },
      },
      { ...vector, id: "qgis-wasser", type: "fill", "source-layer": "wasser", paint: { "fill-color": c(g.water) } },
      { ...vector, id: "qgis-ufer", type: "line", "source-layer": "wasser", paint: { "line-color": c(g.shore), "line-width": 0.6 } },
      {
        ...vector, id: "qgis-wege", type: "line", "source-layer": "wege", layout: round,
        paint: { "line-color": dark ? "#1f1f1f" : "#7a7a7a", "line-width": ["interpolate", ["linear"], ["zoom"], 9, 0.4, 12, 0.9, 16, 1.6] },
      },
      {
        ...vector, id: "qgis-lifte", type: "line", "source-layer": "lifte",
        paint: { "line-color": "#000000", "line-width": 1.5, "line-dasharray": [4, 2, 1, 2] },
      },
      { id: "qgis-relief", type: "raster", source: "qgisRelief" },
      ...border("4", 1.1, 5.3, [10, 6.7], 0.65),
      ...border("2", 1.7, 8.3, [8.9, 3.3, 2.2, 3.3], 0.8),
      // Weicher Rand und graues Relief außerhalb (fade-relief.ts); dunkel etwas dunkler als die Karte
      {
        id: "qgis-rand", type: "raster", source: "qgisRand",
        paint: { "raster-brightness-max": dark ? (winter ? 0.36 : 0.27) : 1, "raster-fade-duration": 150 },
      },
    ],
    names: [
      {
        id: "qgis-hoehe-zahl-20", type: "symbol", source: "qgisHoehen", "source-layer": "h20", minzoom: 14.5,
        layout: { "symbol-placement": "line", "symbol-spacing": 420, "text-max-angle": 60, "text-padding": 4, "text-field": ["get", "k"], "text-font": BOLD, "text-size": 10.7 },
        paint: { "text-color": dark ? "#c3d0dc" : "#323232", "text-halo-color": halo("#fafafa"), "text-halo-width": 1 },
      },
      {
        id: "qgis-hoehe-zahl", type: "symbol", source: "qgisHoehen", "source-layer": "h100", minzoom: 13,
        layout: { "symbol-placement": "line", "symbol-spacing": 260, "text-max-angle": 60, "text-padding": 1, "text-field": ["get", "k"], "text-font": BOLD, "text-size": 10.7 },
        paint: { "text-color": dark ? "#c3d0dc" : "#323232", "text-halo-color": halo("#fafafa"), "text-halo-width": 1 },
      },
      {
        id: "qgis-name-gruppe", type: "symbol", source: "qgisNames", minzoom: 9.5, maxzoom: 15.2, filter: ["==", ["get", "art"], "gruppe"],
        layout: { "symbol-placement": "line-center", "text-field": ["get", "name"], "text-font": ITALIC, "text-size": 14, "text-letter-spacing": 0.24 },
        paint: { "text-color": dark ? "#b5a48f" : "#8c7b67", "text-halo-color": halo("#f3f2ec"), "text-halo-width": 1.5 },
      },
      {
        id: "qgis-name-wasser", type: "symbol", source: "qgisNames", minzoom: 10.9,
        filter: ["all", ["==", ["get", "art"], "wasser"], ["any", ["==", ["get", "gross"], 1], [">=", ["zoom"], 13]]],
        layout: { "text-field": ["get", "name"], "text-font": ITALIC, "text-size": 11.3, "text-letter-spacing": 0.1 },
        paint: { "text-color": dark ? "#8fb8d4" : "#4f7fa0", "text-halo-color": halo("#f3f2ec"), "text-halo-width": 1.5 },
      },
      // Unwichtigere Stufen zuerst: MapLibre platziert die oberste Ebene zuerst, Hauptgipfel haben so Vorrang
      ...[...LEVELS].reverse().flatMap(({ r, minzoom, size }): LayerSpecification[] => [
        {
          id: `qgis-punkt-${r}`, type: "circle", source: "qgisNames", minzoom,
          filter: ["all", ["==", ["get", "art"], "gipfel"], ["==", ["get", "r"], r]],
          paint: {
            "circle-radius": 2.5,
            "circle-color": dark ? "#fafafa" : "#000000",
            "circle-stroke-color": dark ? "#0a0a0a" : "#ffffff",
            "circle-stroke-width": 1.25,
          },
        },
        {
          id: `qgis-name-${r}`, type: "symbol", source: "qgisNames", minzoom,
          filter: ["all", ["==", ["get", "art"], "gipfel"], ["==", ["get", "r"], r]],
          layout: {
            "text-field": ["case", ["==", ["get", "ele"], ""], ["get", "name"], ["concat", ["get", "name"], "\n", ["get", "ele"]]],
            "text-font": ["case", ["==", ["get", "ort"], 1], ["literal", REGULAR], ["literal", BOLD]],
            "text-size": size,
            "text-line-height": 1.15,
            "text-variable-anchor": ["bottom", "top", "left", "right"],
            "text-radial-offset": 0.6,
            "text-padding": 4,
          },
          paint: {
            "text-color": ["case", ["==", ["get", "ort"], 1], dark ? "#d4d4d4" : "#5e5e5e", dark ? "#fafafa" : "#222222"],
            "text-halo-color": halo("#ffffff"),
            "text-halo-width": 1.5,
          },
        },
      ]),
    ],
  }
}

export const QGIS_LAYER_IDS = Object.values(qgisLayers(false, false)).flatMap((ls) => ls.map((l) => l.id))
