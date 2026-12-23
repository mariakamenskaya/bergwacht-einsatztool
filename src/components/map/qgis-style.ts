import type { LayerSpecification, SourceSpecification } from "maplibre-gl"

/**
 * Eigene Karte aus dem QGIS-Projekt „Bergrettung Berchtesgaden“ (public/karte).
 * Flächen, Linien und Namen sind Vektoren und damit in jeder Zoomstufe scharf; nur die Schummerung ist ein Bild
 * (schwarz mit Transparenz, entspricht dem Mischmodus „Multiplizieren“ in QGIS).
 * Farben, Strichstärken und Maßstabsgrenzen sind aus dem Projekt übernommen (1 mm = 3,78 px, 1 pt = 1,33 px).
 */
export const karteUrl = (path: string) => new URL(`${import.meta.env.BASE_URL}karte/`, document.baseURI).href + path
export const karteBounds: [number, number, number, number] = [12.7411, 47.4381, 13.1152, 47.6658]

const url = karteUrl
const bounds = karteBounds

export const qgisSources = (): Record<string, SourceSpecification> => ({
  qgisVector: { type: "vector", tiles: [url("vektor/{z}/{x}/{y}.pbf")], minzoom: 9, maxzoom: 14, bounds },
  qgisRelief: { type: "raster", tiles: [url("relief/{z}/{x}/{y}.webp")], tileSize: 512, minzoom: 9, maxzoom: 14, bounds },
  qgisHoehen: { type: "vector", tiles: [url("hoehen/{z}/{x}/{y}.pbf")], minzoom: 11, maxzoom: 14, bounds },
  qgisNames: { type: "geojson", data: url("namen.geojson") },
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

export function qgisLayers(dark: boolean): { base: LayerSpecification[]; names: LayerSpecification[] } {
  const c = tone(dark)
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
      { id: "qgis-gebiet", type: "fill", source: "qgisNames", filter: ["==", ["get", "art"], "gebiet"], paint: { "fill-color": c("#f3f2ec") } },
      {
        ...vector, id: "qgis-wald", type: "fill", "source-layer": "wald",
        paint: {
          "fill-color": ["match", ["get", "k"], "162,192,157", c("#a2c09d"), c("#bcd4b8")],
          "fill-opacity": 0.7,
          "fill-antialias": false,
        },
      },
      // Höhenlinien: 100 m kräftig, dazwischen 50 m und 20 m fein (Farben und Breiten wie in QGIS)
      {
        id: "qgis-hoehe-20", type: "line", source: "qgisHoehen", "source-layer": "h20", minzoom: 13,
        paint: {
          "line-color": dark ? "#7f96ad" : "#5b738f",
          "line-width": ["case", ["==", ["%", ["to-number", ["get", "k"]], 50], 0], 0.95, 0.5],
          "line-opacity": dark ? 0.45 : 0.65,
        },
      },
      {
        id: "qgis-hoehe-100", type: "line", source: "qgisHoehen", "source-layer": "h100", minzoom: 11,
        paint: {
          "line-color": dark ? "#a9bccf" : "#0c2035",
          "line-width": ["interpolate", ["linear"], ["zoom"], 11, 0.4, 13, 0.9, 14.5, 1.5],
          "line-opacity": ["interpolate", ["linear"], ["zoom"], 11, dark ? 0.25 : 0.35, 13.5, dark ? 0.5 : 0.65],
        },
      },
      { ...vector, id: "qgis-wasser", type: "fill", "source-layer": "wasser", paint: { "fill-color": c("#a6cee3") } },
      { ...vector, id: "qgis-ufer", type: "line", "source-layer": "wasser", paint: { "line-color": c("#4a90c8"), "line-width": 0.6 } },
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
    ],
    names: [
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

export const QGIS_LAYER_IDS = Object.values(qgisLayers(false)).flatMap((ls) => ls.map((l) => l.id))
