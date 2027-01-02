import { addProtocol } from "maplibre-gl"
import { karteUrl } from "@/components/map/qgis-style"

/**
 * Weicher Rand der Einsatzkarte: Außerhalb des Kartengebiets läuft das Gelände als blasses, graues Relief weiter,
 * am Rand blendet es über FADE Meter in die Einsatzkarte über.
 * Die Kacheln werden im Browser aus denselben Höhendaten berechnet wie die 3D-Ansicht; innen sind sie durchsichtig.
 */
const PROTOCOL = "kartenrand"

const DEM = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium"
const SIZE = 256
/** Breite des Übergangs und Streifen direkt an der Kante, der schon ganz grau ist (Meter) */
const FADE = 1800
const EDGE = 120
/** Papierton der Einsatzkarte, etwas grauer */
const PAPER = [244, 244, 241]
/** Kraft der Schatten: 1 = volle Schummerung */
const SHADE = 0.46
const R = 6378137

type XY = [number, number]
const mercator = ([lng, lat]: number[]): XY => [(R * lng * Math.PI) / 180, R * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))]

/** Umriss des Kartengebiets, derselbe wie die Grundfläche der Einsatzkarte */
let outline: Promise<XY[]> | null = null
const loadOutline = () =>
  (outline ??= fetch(karteUrl("namen.geojson"))
    .then((r) => r.json())
    .then((d: { features: { properties: { art: string }; geometry: { coordinates: number[][][] } }[] }) =>
      d.features.find((f) => f.properties.art === "gebiet")!.geometry.coordinates[0].map(mercator),
    )
    .catch((e) => {
      outline = null
      throw e
    }))

/** Abstand zum Rand in Mercator-Metern, innen positiv, außen negativ */
function distance(ring: XY[], x: number, y: number) {
  let min = Infinity
  let inside = false
  for (let i = 1; i < ring.length; i++) {
    const [x1, y1] = ring[i - 1]
    const [x2, y2] = ring[i]
    const dx = x2 - x1
    const dy = y2 - y1
    const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1)))
    min = Math.min(min, (x - x1 - t * dx) ** 2 + (y - y1 - t * dy) ** 2)
    if (y1 > y !== y2 > y && x < (dx * (y - y1)) / dy + x1) inside = !inside
  }
  return inside ? Math.sqrt(min) : -Math.sqrt(min)
}

async function loadHeights(path: string) {
  // Bei sehr schlechtem Netz nicht endlos warten, sonst fehlt so lange auch der weiche Rand
  const res = await fetch(`${DEM}/${path}.png`, { signal: AbortSignal.timeout(8000) })
  if (!res.ok) throw new Error(`Höhenkachel ${path}: ${res.status}`)
  const bitmap = await createImageBitmap(await res.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" })
  const ctx = new OffscreenCanvas(SIZE, SIZE).getContext("2d", { willReadFrequently: true })!
  ctx.drawImage(bitmap, 0, 0)
  const px = ctx.getImageData(0, 0, SIZE, SIZE).data
  const h = new Float32Array(SIZE * SIZE)
  for (let i = 0; i < h.length; i++) h[i] = px[i * 4] * 256 + px[i * 4 + 1] + px[i * 4 + 2] / 256 - 32768
  return h
}

/** Zuletzt benutzte Höhenkacheln; jede wird auch für den Rand ihrer Nachbarn gebraucht. null = nicht geladen */
const cache = new Map<string, Promise<Float32Array | null>>()
function heights(z: number, x: number, y: number) {
  const n = 2 ** z
  const path = `${z}/${(x + n) % n}/${y}`
  let p = cache.get(path)
  if (p) cache.delete(path)
  else
    p = loadHeights(path).catch(() => {
      cache.delete(path)
      return null
    })
  cache.set(path, p)
  if (cache.size > 120) cache.delete(cache.keys().next().value!)
  return p
}

/** Licht aus drei Richtungen (W, NW, N), 45° hoch – weicher als eine einzelne Lichtquelle */
const LIGHTS = [270, 315, 360].map((a) => [Math.sin((a * Math.PI) / 180), Math.cos((a * Math.PI) / 180)])

async function tile(z: number, x: number, y: number, signal: AbortSignal) {
  const ring = await loadOutline()
  const world = 2 * Math.PI * R
  const span = world / 2 ** z
  const left = x * span - world / 2
  const top = world / 2 - y * span
  const lat = 2 * Math.atan(Math.exp((top - span / 2) / R)) - Math.PI / 2
  const scale = Math.cos(lat)

  // Abstand alle 2 Pixel, dazwischen interpoliert
  const N = SIZE / 2 + 1
  const dist = new Float32Array(N * N)
  let min = Infinity
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const d = distance(ring, left + (i * span) / (N - 1), top - (j * span) / (N - 1)) * scale
      dist[j * N + i] = d
      if (d < min) min = d
    }
  // Ganz innen: durchsichtig, ohne Höhendaten zu laden
  if (min > FADE) return createImageBitmap(new ImageData(1, 1))

  // Mit den Nachbarkacheln, damit an den Kachelgrenzen keine Nähte entstehen.
  // Ohne Höhendaten bleibt die Fläche glatt, der weiche Rand aber erhalten.
  const [mid, west, east, north, south] = await Promise.all([heights(z, x, y), heights(z, x - 1, y), heights(z, x + 1, y), heights(z, x, y - 1), heights(z, x, y + 1)])
  signal.throwIfAborted()
  const L = SIZE - 1
  const at = (i: number, j: number) => {
    if (!mid) return 0
    if (i < 0) return west ? west[j * SIZE + L] : mid[j * SIZE]
    if (i > L) return east ? east[j * SIZE] : mid[j * SIZE + L]
    if (j < 0) return north ? north[L * SIZE + i] : mid[i]
    if (j > L) return south ? south[i] : mid[L * SIZE + i]
    return mid[j * SIZE + i]
  }
  const cell = (span / SIZE) * scale
  // Herausgezoomt werden die Hänge in den Daten flacher, deshalb dort etwas überhöht
  const exaggeration = 1.3 + Math.max(0, 12 - z) * 0.35
  const img = new ImageData(SIZE, SIZE)
  for (let j = 0; j < SIZE; j++)
    for (let i = 0; i < SIZE; i++) {
      const k = (j >> 1) * N + (i >> 1)
      const fx = (i & 1) / 2 + 0.25
      const fy = (j & 1) / 2 + 0.25
      const d = (dist[k] * (1 - fx) + dist[k + 1] * fx) * (1 - fy) + (dist[k + N] * (1 - fx) + dist[k + N + 1] * fx) * fy
      const t = Math.max(0, Math.min(1, (FADE - d) / (FADE - EDGE)))
      if (t === 0) continue
      const gx = ((at(i + 1, j) - at(i - 1, j)) / (2 * cell)) * exaggeration
      const gy = ((at(i, j - 1) - at(i, j + 1)) / (2 * cell)) * exaggeration
      const len = Math.sqrt(1 + gx * gx + gy * gy)
      let light = 0
      for (const [lx, ly] of LIGHTS) light += Math.max(0, (1 - gx * lx - gy * ly) / len) * Math.SQRT1_2
      const s = 1 - SHADE * (1 - Math.min(1, light / LIGHTS.length))
      const o = (j * SIZE + i) * 4
      img.data[o] = PAPER[0] * s
      img.data[o + 1] = PAPER[1] * s
      img.data[o + 2] = PAPER[2] * s
      img.data[o + 3] = 255 * t * t * (3 - 2 * t)
    }
  return createImageBitmap(img)
}

addProtocol(PROTOCOL, async ({ url }, { signal }) => {
  const [z, x, y] = url.slice(PROTOCOL.length + 3).split("/").map(Number)
  return { data: await tile(z, x, y, signal) }
})
