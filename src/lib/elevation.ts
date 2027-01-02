// Höhe eines Punktes aus dem lokalen Höhenraster (≈ 20 m), für den Steckbrief auf der Karte

import type { LngLat } from "@/lib/geo"

type Grid = {
  n: number
  heights: Float32Array // m
  bbox: { minX: number; minY: number; maxX: number; maxY: number } // EPSG:3857
}

const R = 6378137
const toMerc = ([lon, lat]: LngLat) => [
  (lon * Math.PI * R) / 180,
  R * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)),
]
let gridPromise: Promise<Grid> | null = null

function loadGrid() {
  gridPromise ??= (async () => {
    const [meta, buf] = await Promise.all([
      fetch(`${import.meta.env.BASE_URL}terrain/analysis.json`).then((r) => r.json()),
      fetch(`${import.meta.env.BASE_URL}terrain/analysis.bin`).then((r) => r.arrayBuffer()),
    ])
    const raw = new Uint16Array(buf)
    const heights = new Float32Array(raw.length)
    for (let i = 0; i < raw.length; i++) heights[i] = raw[i] / 10
    return { n: meta.grid, heights, bbox: meta.bbox3857 }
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
