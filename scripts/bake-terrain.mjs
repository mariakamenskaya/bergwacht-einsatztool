// Bereitet das 3D-Geländemodell des Watzmanns vor.
//   Höhe:     AWS Terrain Tiles (Terrarium, z14 ≈ 6,5 m) → public/terrain/heights.bin (Uint16, Dezimeter)
//   Luftbild: Bayerische Vermessungsverwaltung, DOP40 (Open Data, CC BY 4.0) → public/terrain/dop.jpg
// Aufruf: node scripts/bake-terrain.mjs
import { writeFile } from "node:fs/promises"
import { PNG } from "pngjs"

const OUT = new URL("../public/terrain/", import.meta.url)

// Ausschnitt: Watzmann-Massiv inkl. Watzmannkinder, Kleiner Watzmann, Wimbachtal
const CENTER = { lat: 47.5665, lon: 12.9235 }
const HALF_M = 4400 // halbe Kantenlänge in echten Metern
const GRID = 512 // Höhenraster GRID × GRID
const Z = 14
const TEX = 4096

const R = 6378137
const toMerc = (lat, lon) => [
  (lon * Math.PI * R) / 180,
  R * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)),
]
const scale = 1 / Math.cos((CENTER.lat * Math.PI) / 180) // Mercator-Verzerrung
const [cx, cy] = toMerc(CENTER.lat, CENTER.lon)
const h = HALF_M * scale
const bbox = { minX: cx - h, minY: cy - h, maxX: cx + h, maxY: cy + h }

// --- Höhen -----------------------------------------------------------------
const WORLD = 2 * Math.PI * R
const tileSize = WORLD / 2 ** Z
const tx = (x) => (x + WORLD / 2) / tileSize
const ty = (y) => (WORLD / 2 - y) / tileSize

const tiles = new Map()
async function tile(x, y) {
  const key = `${x}/${y}`
  if (!tiles.has(key)) {
    const url = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${x}/${y}.png`
    const res = await fetch(url)
    if (!res.ok) throw new Error(`${url}: ${res.status}`)
    tiles.set(key, PNG.sync.read(Buffer.from(await res.arrayBuffer())))
  }
  return tiles.get(key)
}

async function elevAt(fx, fy) {
  // fx/fy: fractional global pixel coords at zoom Z (256 px tiles)
  const px = fx * 256 - 0.5
  const py = fy * 256 - 0.5
  const x0 = Math.floor(px)
  const y0 = Math.floor(py)
  const sample = async (gx, gy) => {
    const t = await tile(Math.floor(gx / 256), Math.floor(gy / 256))
    const i = (((gy % 256) + 256) % 256) * 256 + (((gx % 256) + 256) % 256)
    const d = t.data
    return d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768
  }
  const a = await sample(x0, y0)
  const b = await sample(x0 + 1, y0)
  const c = await sample(x0, y0 + 1)
  const e = await sample(x0 + 1, y0 + 1)
  const u = px - x0
  const v = py - y0
  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + e * u * v
}

const heights = new Uint16Array(GRID * GRID)
let min = Infinity
let max = -Infinity
for (let j = 0; j < GRID; j++) {
  const y = bbox.maxY - ((bbox.maxY - bbox.minY) * j) / (GRID - 1)
  for (let i = 0; i < GRID; i++) {
    const x = bbox.minX + ((bbox.maxX - bbox.minX) * i) / (GRID - 1)
    const m = await elevAt(tx(x), ty(y))
    heights[j * GRID + i] = Math.max(0, Math.round(m * 10))
    min = Math.min(min, m)
    max = Math.max(max, m)
  }
}
await writeFile(new URL("heights.bin", OUT), Buffer.from(heights.buffer))
console.log(`Höhen: ${tiles.size} Kacheln, ${min.toFixed(0)}–${max.toFixed(0)} m`)

// --- Luftbild ----------------------------------------------------------------
const wms = new URL("https://geoservices.bayern.de/od/wms/dop/v1/dop40")
Object.entries({
  SERVICE: "WMS",
  VERSION: "1.1.1",
  REQUEST: "GetMap",
  LAYERS: "by_dop40c",
  STYLES: "",
  SRS: "EPSG:3857",
  BBOX: [bbox.minX, bbox.minY, bbox.maxX, bbox.maxY].join(","),
  WIDTH: TEX,
  HEIGHT: TEX,
  FORMAT: "image/jpeg",
}).forEach(([k, v]) => wms.searchParams.set(k, String(v)))
const img = await fetch(wms)
const type = img.headers.get("content-type")
if (!img.ok || !type?.startsWith("image/")) throw new Error(`DOP: ${img.status} ${type} ${await img.text()}`)
await writeFile(new URL("dop.jpg", OUT), Buffer.from(await img.arrayBuffer()))
console.log("Luftbild: dop.jpg", TEX, "px")

await writeFile(
  new URL("meta.json", OUT),
  JSON.stringify(
    {
      center: CENTER,
      sizeMeters: HALF_M * 2,
      grid: GRID,
      minElevation: Math.round(min),
      maxElevation: Math.round(max),
      bbox3857: bbox,
      sources: {
        elevation: "AWS Terrain Tiles (Terrarium), Mapzen/Joerd – z14",
        imagery: "Bayerische Vermessungsverwaltung – DOP40, CC BY 4.0",
      },
    },
    null,
    2,
  ),
)

// --- Höhenraster für die Höhenangabe im Steckbrief (größerer Ausschnitt, inkl. Berchtesgaden Hbf & Blaueishütte) ---
{
  const A_CENTER = { lat: 47.586, lon: 12.94 }
  const A_HALF = 7200
  const A_GRID = 720 // ≈ 20 m
  const s = 1 / Math.cos((A_CENTER.lat * Math.PI) / 180)
  const [ax, ay] = toMerc(A_CENTER.lat, A_CENTER.lon)
  const ah = A_HALF * s
  const ab = { minX: ax - ah, minY: ay - ah, maxX: ax + ah, maxY: ay + ah }
  const out = new Uint16Array(A_GRID * A_GRID)
  for (let j = 0; j < A_GRID; j++) {
    const y = ab.maxY - ((ab.maxY - ab.minY) * j) / (A_GRID - 1)
    for (let i = 0; i < A_GRID; i++) {
      const x = ab.minX + ((ab.maxX - ab.minX) * i) / (A_GRID - 1)
      out[j * A_GRID + i] = Math.max(0, Math.round((await elevAt(tx(x), ty(y))) * 10))
    }
  }
  await writeFile(new URL("analysis.bin", OUT), Buffer.from(out.buffer))
  await writeFile(
    new URL("analysis.json", OUT),
    JSON.stringify({ center: A_CENTER, sizeMeters: A_HALF * 2, grid: A_GRID, bbox3857: ab }, null, 2),
  )
  console.log(`Analyse-Raster: ${A_GRID}², ${tiles.size} Kacheln gesamt`)
}
