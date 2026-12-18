/**
 * Farbcodierung Wetter (Figma „Card/Wetter Tabelle“)
 * Temperatur: unter 3 °C kalt (blau), über 25 °C warm (rot)
 * Wind/Böen:  über 30 km/h Hubschrauber eingeschränkt (orange),
 *             über 50 km/h Hubschrauber fliegt nicht / sehr schwierig (rot)
 */
export type WxLevel = "cold" | "hot" | "wind" | "storm" | null

export const TEMP_COLD_C = 3
export const TEMP_HOT_C = 25
export const WIND_LIMITED_KMH = 30
export const WIND_NOFLY_KMH = 50

export function tempLevel(t: number): WxLevel {
  if (t < TEMP_COLD_C) return "cold"
  if (t > TEMP_HOT_C) return "hot"
  return null
}

export function windLevel(kmh: number | undefined): WxLevel {
  if (kmh == null) return null
  if (kmh > WIND_NOFLY_KMH) return "storm"
  if (kmh > WIND_LIMITED_KMH) return "wind"
  return null
}

/** Hintergrund für Badges (Text weiß) */
export const WX_BG: Record<Exclude<WxLevel, null>, string> = {
  cold: "bg-wx-cold",
  hot: "bg-wx-danger",
  wind: "bg-wx-warn",
  storm: "bg-wx-danger",
}

/** Textfarbe für Fließtext */
export const WX_TEXT: Record<Exclude<WxLevel, null>, string> = {
  cold: "text-wx-cold",
  hot: "text-wx-danger",
  wind: "text-wx-warn",
  storm: "text-wx-danger",
}

export function fmtTemp(t: number) {
  return `${t.toLocaleString("de-DE", { maximumFractionDigits: 1 })} °C`
}
