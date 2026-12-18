// Koordinaten-Helfer: UTM (ETRS89/WGS84), Eingabe-Erkennung, sprechende Ortsbeschreibung.

export type LngLat = [number, number] // [lon, lat]

/* ------------------------------------------------------------------ UTM */

const A = 6378137
const F = 1 / 298.257223563
const E2 = F * (2 - F)
const EP2 = E2 / (1 - E2)
const K0 = 0.9996
const BANDS = "CDEFGHJKLMNPQRSTUVWXX"

export type Utm = { zone: number; band: string; easting: number; northing: number }

export function toUtm(lat: number, lon: number): Utm {
  const zone = Math.floor((lon + 180) / 6) + 1
  const lon0 = ((zone - 1) * 6 - 180 + 3) * (Math.PI / 180)
  const φ = (lat * Math.PI) / 180
  const λ = (lon * Math.PI) / 180
  const N = A / Math.sqrt(1 - E2 * Math.sin(φ) ** 2)
  const T = Math.tan(φ) ** 2
  const C = EP2 * Math.cos(φ) ** 2
  const Aa = Math.cos(φ) * (λ - lon0)
  const M =
    A *
    ((1 - E2 / 4 - (3 * E2 ** 2) / 64 - (5 * E2 ** 3) / 256) * φ -
      ((3 * E2) / 8 + (3 * E2 ** 2) / 32 + (45 * E2 ** 3) / 1024) * Math.sin(2 * φ) +
      ((15 * E2 ** 2) / 256 + (45 * E2 ** 3) / 1024) * Math.sin(4 * φ) -
      ((35 * E2 ** 3) / 3072) * Math.sin(6 * φ))
  const easting =
    K0 * N * (Aa + ((1 - T + C) * Aa ** 3) / 6 + ((5 - 18 * T + T ** 2 + 72 * C - 58 * EP2) * Aa ** 5) / 120) +
    500000
  let northing =
    K0 *
    (M +
      N *
        Math.tan(φ) *
        (Aa ** 2 / 2 +
          ((5 - T + 9 * C + 4 * C ** 2) * Aa ** 4) / 24 +
          ((61 - 58 * T + T ** 2 + 600 * C - 330 * EP2) * Aa ** 6) / 720))
  if (lat < 0) northing += 10000000
  const band = BANDS[Math.floor((lat + 80) / 8)] ?? "X"
  return { zone, band, easting, northing }
}

export function fromUtm(zone: number, easting: number, northing: number, north = true): LngLat {
  const x = easting - 500000
  const y = north ? northing : northing - 10000000
  const lon0 = ((zone - 1) * 6 - 180 + 3) * (Math.PI / 180)
  const M = y / K0
  const μ = M / (A * (1 - E2 / 4 - (3 * E2 ** 2) / 64 - (5 * E2 ** 3) / 256))
  const e1 = (1 - Math.sqrt(1 - E2)) / (1 + Math.sqrt(1 - E2))
  const φ1 =
    μ +
    ((3 * e1) / 2 - (27 * e1 ** 3) / 32) * Math.sin(2 * μ) +
    ((21 * e1 ** 2) / 16 - (55 * e1 ** 4) / 32) * Math.sin(4 * μ) +
    ((151 * e1 ** 3) / 96) * Math.sin(6 * μ)
  const N1 = A / Math.sqrt(1 - E2 * Math.sin(φ1) ** 2)
  const T1 = Math.tan(φ1) ** 2
  const C1 = EP2 * Math.cos(φ1) ** 2
  const R1 = (A * (1 - E2)) / (1 - E2 * Math.sin(φ1) ** 2) ** 1.5
  const D = x / (N1 * K0)
  const lat =
    φ1 -
    ((N1 * Math.tan(φ1)) / R1) *
      (D ** 2 / 2 -
        ((5 + 3 * T1 + 10 * C1 - 4 * C1 ** 2 - 9 * EP2) * D ** 4) / 24 +
        ((61 + 90 * T1 + 298 * C1 + 45 * T1 ** 2 - 252 * EP2 - 3 * C1 ** 2) * D ** 6) / 720)
  const lon =
    lon0 +
    (D - ((1 + 2 * T1 + C1) * D ** 3) / 6 + ((5 - 2 * C1 + 28 * T1 - 3 * C1 ** 2 + 8 * EP2 + 24 * T1 ** 2) * D ** 5) / 120) /
      Math.cos(φ1)
  return [(lon * 180) / Math.PI, (lat * 180) / Math.PI]
}

/** „33T 345 678 5 269 876“ — Leerzeichen in Tausendergruppen wie im Funkverkehr. */
export function fmtUtm(lat: number, lon: number) {
  const u = toUtm(lat, lon)
  const g = (n: number) => Math.round(n).toLocaleString("de-DE").replace(/\./g, " ")
  return `${u.zone}${u.band} ${g(u.easting)} ${g(u.northing)}`
}

export const fmtLatLon = (lat: number, lon: number) =>
  `${lat.toFixed(5).replace(".", ",")}° N  ${lon.toFixed(5).replace(".", ",")}° O`

/* ------------------------------------------------------- Eingabe-Erkennung */

export type ParsedCoord = { lngLat: LngLat; format: "Dezimalgrad" | "UTM"; note?: string }

/** Plausibler Bereich (Berchtesgadener Land, großzügig) zur Erkennung vertauschter Werte. */
const inArea = (lat: number, lon: number) => lat > 46.5 && lat < 48.5 && lon > 11.5 && lon < 14.5

export function parseCoordinate(input: string): ParsedCoord | null {
  const s = input.trim().replace(/[°NnOoEe]/g, " ")

  // UTM: 33T 345678 5269876 (auch 33 T, mit Leerzeichen in den Zahlen nur ohne Gruppen)
  const utm = s.match(/^(\d{1,2})\s*([C-Xc-x])\s+(\d{6}(?:[.,]\d+)?)\s+(\d{7}(?:[.,]\d+)?)$/)
  if (utm) {
    const zone = Number(utm[1])
    const e = Number(utm[3].replace(",", "."))
    const n = Number(utm[4].replace(",", "."))
    const ll = fromUtm(zone, e, n, utm[2].toUpperCase() >= "N")
    return { lngLat: ll, format: "UTM" }
  }

  // Dezimalgrad: „47.5542, 12.9225“ oder „47,5542 12,9225“
  const nums = s.match(/-?\d{1,3}(?:[.,]\d+)?/g)
  if (nums && nums.length === 2) {
    const [a, b] = nums.map((n) => Number(n.replace(",", ".")))
    if (inArea(a, b)) return { lngLat: [b, a], format: "Dezimalgrad" }
    if (inArea(b, a))
      return {
        lngLat: [a, b],
        format: "Dezimalgrad",
        note: "Breite und Länge waren vertauscht – automatisch korrigiert",
      }
  }
  return null
}

/* ------------------------------------------------- Sprechende Beschreibung */

export type NamedPlace = { name: string; gen: string; lngLat: LngLat; elevation?: number; kind: string }

export function distanceM([lon1, lat1]: LngLat, [lon2, lat2]: LngLat) {
  const R = 6371000
  const φ1 = (lat1 * Math.PI) / 180
  const φ2 = (lat2 * Math.PI) / 180
  const dφ = φ2 - φ1
  const dλ = ((lon2 - lon1) * Math.PI) / 180
  const h = Math.sin(dφ / 2) ** 2 + Math.cos(φ1) * Math.cos(φ2) * Math.sin(dλ / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

const DIRS = ["nördlich", "nordöstlich", "östlich", "südöstlich", "südlich", "südwestlich", "westlich", "nordwestlich"]

/** z. B. „ca. 300 m nördlich der Blaueishütte“ */
export function describe(p: LngLat, places: NamedPlace[]) {
  let best: NamedPlace | null = null
  let bestD = Infinity
  for (const pl of places) {
    const d = distanceM(p, pl.lngLat)
    if (d < bestD) {
      bestD = d
      best = pl
    }
  }
  if (!best) return ""
  if (bestD < 60) return `direkt bei ${best.name}`
  const dy = p[1] - best.lngLat[1]
  const dx = (p[0] - best.lngLat[0]) * Math.cos((p[1] * Math.PI) / 180)
  const bearing = (Math.atan2(dx, dy) * 180) / Math.PI
  const dir = DIRS[Math.round(((bearing + 360) % 360) / 45) % 8]
  const dist = bestD < 1000 ? `${Math.round(bestD / 50) * 50} m` : `${(bestD / 1000).toFixed(1).replace(".", ",")} km`
  return `ca. ${dist} ${dir} ${best.gen}`
}
