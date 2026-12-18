// Erreichbarkeit im Gelände („Wie weit kommt eine Person in X Minuten?“).
// Kürzeste Gehzeit über ein Höhenraster (≈ 20 m) mit Toblers Wanderfunktion:
//   v = 6 · e^(−3,5 · |Steigung + 0,05|) km/h   (weglos: × 0,6)
// Hänge steiler als MAX_SLOPE gelten als nicht begehbar (Fels/Absturzgelände).

import type { LngLat } from "@/lib/geo"

type Grid = {
  n: number
  heights: Float32Array // m
  cell: number // m (echte Distanz pro Zelle)
  bbox: { minX: number; minY: number; maxX: number; maxY: number } // EPSG:3857
}

const R = 6378137
const toMerc = ([lon, lat]: LngLat) => [
  (lon * Math.PI * R) / 180,
  R * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)),
]
const toLngLat = (x: number, y: number): LngLat => [
  (x / R) * (180 / Math.PI),
  (2 * Math.atan(Math.exp(y / R)) - Math.PI / 2) * (180 / Math.PI),
]

let gridPromise: Promise<Grid> | null = null

export function loadGrid() {
  gridPromise ??= (async () => {
    const [meta, buf] = await Promise.all([
      fetch(`${import.meta.env.BASE_URL}terrain/analysis.json`).then((r) => r.json()),
      fetch(`${import.meta.env.BASE_URL}terrain/analysis.bin`).then((r) => r.arrayBuffer()),
    ])
    const raw = new Uint16Array(buf)
    const heights = new Float32Array(raw.length)
    for (let i = 0; i < raw.length; i++) heights[i] = raw[i] / 10
    return { n: meta.grid, heights, cell: meta.sizeMeters / (meta.grid - 1), bbox: meta.bbox3857 }
  })()
  return gridPromise
}

export async function elevationAt(p: LngLat) {
  const g = await loadGrid()
  const ij = toCell(g, p)
  return ij ? g.heights[ij[1] * g.n + ij[0]] : null
}

function toCell(g: Grid, p: LngLat) {
  const [x, y] = toMerc(p)
  const i = Math.round(((x - g.bbox.minX) / (g.bbox.maxX - g.bbox.minX)) * (g.n - 1))
  const j = Math.round(((g.bbox.maxY - y) / (g.bbox.maxY - g.bbox.minY)) * (g.n - 1))
  if (i < 0 || j < 0 || i >= g.n || j >= g.n) return null
  return [i, j] as const
}

export type ReachOptions = { minutes: number; night: boolean; offTrail?: boolean }
export const MAX_SLOPE = 1.0 // tan(45°)

export type ReachResult = {
  times: Float32Array // Minuten je Zelle, Infinity = nicht erreicht
  n: number
  /** Ausschnitt mit erreichten Zellen */
  crop: { i0: number; j0: number; i1: number; j1: number }
  /** Ecken des Ausschnitts (für MapLibre image source: oben-links, oben-rechts, unten-rechts, unten-links) */
  corners: [LngLat, LngLat, LngLat, LngLat]
  areaKm2: number
}

/** Dijkstra mit Binär-Heap, bricht bei maxMinutes ab. */
export async function computeReach(origin: LngLat, opt: ReachOptions): Promise<ReachResult | null> {
  const g = await loadGrid()
  const start = toCell(g, origin)
  if (!start) return null
  const { n, heights, cell } = g
  const factor = (opt.night ? 0.6 : 1) * (opt.offTrail === false ? 1 : 0.8)
  const times = new Float32Array(n * n).fill(Infinity)

  // Heap mit (Zeit, Index)
  let size = 0
  let hk = new Float32Array(1 << 16)
  let hv = new Int32Array(1 << 16)
  const push = (k: number, v: number) => {
    if (size === hk.length) {
      const nk = new Float32Array(size * 2)
      nk.set(hk)
      hk = nk
      const nv = new Int32Array(size * 2)
      nv.set(hv)
      hv = nv
    }
    let i = size++
    while (i > 0) {
      const p = (i - 1) >> 1
      if (hk[p] <= k) break
      hk[i] = hk[p]
      hv[i] = hv[p]
      i = p
    }
    hk[i] = k
    hv[i] = v
  }
  const pop = () => {
    const v = hv[0]
    const k = hk[0]
    const lk = hk[--size]
    const lv = hv[size]
    let i = 0
    for (;;) {
      let c = 2 * i + 1
      if (c >= size) break
      if (c + 1 < size && hk[c + 1] < hk[c]) c++
      if (hk[c] >= lk) break
      hk[i] = hk[c]
      hv[i] = hv[c]
      i = c
    }
    hk[i] = lk
    hv[i] = lv
    return [k, v] as const
  }

  const DI = [1, -1, 0, 0, 1, 1, -1, -1]
  const DJ = [0, 0, 1, -1, 1, -1, 1, -1]
  const DD = [1, 1, 1, 1, Math.SQRT2, Math.SQRT2, Math.SQRT2, Math.SQRT2]

  const s = start[1] * n + start[0]
  times[s] = 0
  push(0, s)
  let i0 = start[0]
  let i1 = start[0]
  let j0 = start[1]
  let j1 = start[1]
  let reached = 0

  while (size > 0) {
    const [t, idx] = pop()
    if (t > times[idx]) continue
    if (t > opt.minutes) break
    reached++
    const ci = idx % n
    const cj = (idx / n) | 0
    if (ci < i0) i0 = ci
    if (ci > i1) i1 = ci
    if (cj < j0) j0 = cj
    if (cj > j1) j1 = cj
    const h = heights[idx]
    for (let d = 0; d < 8; d++) {
      const ni = ci + DI[d]
      const nj = cj + DJ[d]
      if (ni < 0 || nj < 0 || ni >= n || nj >= n) continue
      const nIdx = nj * n + ni
      const dist = cell * DD[d]
      const slope = (heights[nIdx] - h) / dist
      if (Math.abs(slope) > MAX_SLOPE) continue
      const kmh = 6 * Math.exp(-3.5 * Math.abs(slope + 0.05)) * factor
      const nt = t + (dist / 1000 / kmh) * 60
      if (nt < times[nIdx]) {
        times[nIdx] = nt
        push(nt, nIdx)
      }
    }
  }

  const { minX, minY, maxX, maxY } = g.bbox
  const sx = (maxX - minX) / (n - 1)
  const sy = (maxY - minY) / (n - 1)
  const X = (i: number) => minX + i * sx
  const Y = (j: number) => maxY - j * sy
  // Zellränder (±½ Zelle)
  const left = X(i0) - sx / 2
  const right = X(i1) + sx / 2
  const top = Y(j0) + sy / 2
  const bottom = Y(j1) - sy / 2
  return {
    times,
    n,
    crop: { i0, j0, i1, j1 },
    corners: [toLngLat(left, top), toLngLat(right, top), toLngLat(right, bottom), toLngLat(left, bottom)],
    areaKm2: (reached * cell * cell) / 1e6,
  }
}

/** Bänder als RGBA-Bild (für MapLibre image source). */
export function renderReach(r: ReachResult, bands: number[], rgb: [number, number, number]) {
  const { i0, j0, i1, j1 } = r.crop
  const w = i1 - i0 + 1
  const h = j1 - j0 + 1
  const canvas = document.createElement("canvas")
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext("2d")!
  const img = ctx.createImageData(w, h)
  const bandOf = (t: number) => bands.findIndex((b) => t <= b)
  const alphas = [150, 105, 70, 45]
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const idx = (j + j0) * r.n + (i + i0)
      const t = r.times[idx]
      if (!Number.isFinite(t)) continue
      const b = bandOf(t)
      if (b < 0) continue
      // Bandgrenze → kräftigere Linie
      const right = i + 1 < w ? bandOf(r.times[idx + 1]) : -2
      const down = j + 1 < h ? bandOf(r.times[idx + r.n]) : -2
      const edge = right !== b || down !== b
      const o = (j * w + i) * 4
      img.data[o] = rgb[0]
      img.data[o + 1] = rgb[1]
      img.data[o + 2] = rgb[2]
      img.data[o + 3] = edge ? 235 : alphas[b] ?? 40
    }
  }
  ctx.putImageData(img, 0, 0)
  return canvas.toDataURL()
}
