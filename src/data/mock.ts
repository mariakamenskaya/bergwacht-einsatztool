// Szenario: Freitag, 27.11.2026, kurz vor 21:48 — Bergwacht Ramsau, kein aktiver Einsatz.
// Um 21:48:00 (≈ 6 s nach dem Laden) kommt die Nachalarmierung der ILS.
export const SCENARIO_START = new Date(2026, 10, 27, 21, 47, 54)
export const ALARM_AT = new Date(2026, 10, 27, 21, 48, 0)

/** Ausgeklappte Meldung (Dialog) */
export type EventDetail = {
  title: string
  /** Absender; entfällt bei der Alarmierung */
  source?: string
  message: string
  facts: { label: string; value: string | string[]; muted?: boolean }[]
  /** Zusammenfassung statt Wortlaut: ohne Anführungszeichen, im Protokoll nicht wiederholt */
  summary?: boolean
}

export type DayEvent = {
  time: string
  text: string
  detail?: EventDetail
  /** Wer den Eintrag ausgelöst hat, für das Einsatzprotokoll */
  source?: string
  /** Nur im Einsatzprotokoll, nicht in den Tagesereignissen und im Verlauf (z. B. einzelne Rückmeldungen) */
  protocolOnly?: boolean
}

export const dayEvents: DayEvent[] = [
  { time: "21:40", text: "BGW Ramsau 7/2 → Status 2 (Wache)" },
  { time: "20:12", text: "M. Huber wieder verfügbar (Alamos)" },
  { time: "18:05", text: "DWD: Windwarnung aufgehoben" },
  { time: "16:48", text: "Übung LVS-Suche Hintersee beendet" },
  { time: "14:20", text: "Fahrzeugcheck BGW Ramsau 1/1 i. O." },
  { time: "07:00", text: "Dienstbeginn Bereitschaft" },
]

export type Qualification = { label: string; available: number }

export const qualifications: Qualification[] = [
  { label: "Bodenretter", available: 5 },
  { label: "Luftretter", available: 4 },
  { label: "Sanitäter", available: 4 },
  { label: "Einsatzleiter", available: 2 },
  { label: "Bergarzt", available: 1 },
  { label: "Drohnenpilot", available: 2 },
  { label: "Hundeführer", available: 0 },
]

export const resourceTypes: Qualification[] = [
  { label: "Wache", available: 1 },
  { label: "Fahrzeuge", available: 4 },
  { label: "Tankanhänger", available: 1 },
  { label: "Drohne", available: 1 },
  { label: "Spezialeinsatzkräfte", available: 0 },
]

export const forces = { status2: 12, status6: 1 }
export const resources = { status2: 13, status6: 1, helicopterReadiness: 80 }

type Wind = { speed: number; dir: number; dirLabel: string }

export type WeatherPoint = {
  name: string
  elevation: number
  condition: string
  temp: number
  /** null = keine Messung an dieser Station */
  wind: Wind | null
  gust: Wind | null
  /** Schneehöhe in cm, null = keine */
  snow: number | null
}

// Werte wie in Figma „Card/Wetter Tabelle“.
// Windrichtung in Grad, aus der der Wind kommt (meteorologisch).
export const weatherPoints: WeatherPoint[] = [
  {
    name: "Watzmanngrat",
    elevation: 2635,
    condition: "bewölkt",
    temp: -0.5,
    wind: { speed: 37, dir: 270, dirLabel: "W" },
    gust: { speed: 56, dir: 270, dirLabel: "W" },
    snow: null,
  },
  {
    name: "Watzmannhaus",
    elevation: 1928,
    condition: "bewölkt",
    temp: 4.4,
    wind: { speed: 16, dir: 315, dirLabel: "NW" },
    gust: { speed: 34, dir: 0, dirLabel: "N" },
    snow: null,
  },
  {
    name: "Blaueis",
    elevation: 1650,
    condition: "Nebel",
    temp: 8,
    wind: { speed: 9, dir: 270, dirLabel: "W" },
    gust: { speed: 24, dir: 0, dirLabel: "N" },
    snow: 7,
  },
  {
    name: "Kühroint",
    elevation: 1420,
    condition: "Nebel",
    temp: 6,
    wind: { speed: 1, dir: 0, dirLabel: "N" },
    gust: { speed: 6, dir: 90, dirLabel: "O" },
    snow: null,
  },
  {
    name: "Alpelwand",
    elevation: 913,
    condition: "leichter Regen",
    temp: 11.6,
    wind: { speed: 3, dir: 225, dirLabel: "SW" },
    gust: { speed: 6, dir: 180, dirLabel: "S" },
    snow: 6,
  },
  {
    name: "Hintersee",
    elevation: 830,
    condition: "leichter Regen",
    temp: 13,
    wind: null,
    gust: null,
    snow: null,
  },
]

export type Alarm = {
  type: string
  keywords: string[]
  message: string
  facts: { label: string; value: string | string[]; muted?: boolean }[]
  callback: { name: string; phone: string }
}

export const missingPersonAlarm: Alarm = {
  type: "Nachalarmierung",
  keywords: ["Vermisste Person", "Alpine Einsatzgruppe der Polizei"],
  message:
    "Angehörige (Mutter) melden: Sohn (34) und seine Freundin von Watzmann-Überschreitung nicht zurück. Letzter Kontakt heute 06:40 per Whatsapp aus dem Zug. Anreise mit dem Zug, kein Auto am Parkplatz.",
  facts: [
    { label: "Einsatzort", value: "Watzmann Gebiet" },
    { label: "Höhe", value: "nicht bekannt" },
    { label: "Koordinaten", value: "nicht bekannt" },
    { label: "what3words", value: "///platzhalter.wort.ort", muted: true },
    { label: "Melder", value: ["Angehörige (Mutter)", "0151 •••• 4821"] },
    {
      label: "Notizen",
      value: [
        "Start der Tour vom Hauptbahnhof Berchtesgaden",
        "Alpine Einsatzgruppe der Polizei braucht Unterstützung",
      ],
    },
  ],
  callback: { name: "Angehörige (Mutter)", phone: "0151 •••• 4821" },
}
