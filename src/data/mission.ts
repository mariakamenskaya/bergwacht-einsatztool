import type { LngLat, NamedPlace } from "@/lib/geo"

// Einsatz „Vermisstensuche Watzmann“ — Szenario-Daten. Koordinaten der Route sind schematisch
// (Stützpunkte entlang des Normalwegs), keine exakte Weggeometrie.

export const START: NamedPlace = {
  name: "Berchtesgaden Hbf",
  gen: "des Hauptbahnhofs Berchtesgaden",
  lngLat: [13.0044, 47.6273],
  elevation: 532,
  kind: "Startpunkt",
}

export const PLACES: NamedPlace[] = [
  START,
  { name: "Wimbachbrücke", gen: "der Wimbachbrücke", lngLat: [12.9266, 47.6036], elevation: 634, kind: "Bushalt / Parkplatz" },
  { name: "Ramsau", gen: "von Ramsau", lngLat: [12.8953, 47.6067], elevation: 669, kind: "Ort" },
  { name: "Ilsank", gen: "von Ilsank", lngLat: [12.964, 47.6235], elevation: 560, kind: "Ort" },
  { name: "Stubenalm", gen: "der Stubenalm", lngLat: [12.9381, 47.5918], elevation: 1150, kind: "Alm" },
  { name: "Mitterkaseralm", gen: "der Mitterkaseralm", lngLat: [12.9361, 47.5823], elevation: 1400, kind: "Alm" },
  { name: "Falzalm", gen: "der Falzalm", lngLat: [12.9313, 47.5768], elevation: 1620, kind: "Alm" },
  { name: "Watzmannhaus", gen: "des Watzmannhauses", lngLat: [12.9272, 47.5719], elevation: 1930, kind: "Hütte" },
  { name: "Hocheck", gen: "des Hochecks", lngLat: [12.9239, 47.5611], elevation: 2651, kind: "Gipfel" },
  { name: "Mittelspitze", gen: "der Mittelspitze", lngLat: [12.9225, 47.5542], elevation: 2713, kind: "Gipfel" },
  { name: "Südspitze", gen: "der Südspitze", lngLat: [12.9167, 47.5469], elevation: 2712, kind: "Gipfel" },
  { name: "Kleiner Watzmann", gen: "des Kleinen Watzmanns", lngLat: [12.9536, 47.5606], elevation: 2307, kind: "Gipfel" },
  { name: "Wimbachgrieshütte", gen: "der Wimbachgrieshütte", lngLat: [12.8936, 47.5508], elevation: 1327, kind: "Hütte" },
  { name: "Wimbachschloss", gen: "des Wimbachschlosses", lngLat: [12.9083, 47.5776], elevation: 937, kind: "Hütte" },
  { name: "Kührointalm", gen: "der Kührointalm", lngLat: [12.9556, 47.5761], elevation: 1420, kind: "Hütte" },
  { name: "Blaueishütte", gen: "der Blaueishütte", lngLat: [12.8642, 47.5803], elevation: 1680, kind: "Hütte" },
  { name: "Hochkalter", gen: "des Hochkalters", lngLat: [12.8661, 47.5694], elevation: 2607, kind: "Gipfel" },
  { name: "St. Bartholomä", gen: "von St. Bartholomä", lngLat: [12.9686, 47.5469], elevation: 604, kind: "Ort" },
]

const at = (name: string): LngLat => PLACES.find((p) => p.name === name)!.lngLat

const KOENIGSSEE: LngLat = [12.9878, 47.5917]

/** Wie es ab dem Hbf weiterging, ist unbekannt: mögliche Wege zu den Ausgangspunkten (gestrichelt) */
export const ONWARD: { name: string; coords: LngLat[] }[] = [
  { name: "Bus 846 zur Wimbachbrücke", coords: [START.lngLat, [12.986, 47.63], at("Ilsank"), [12.945, 47.614], at("Wimbachbrücke")] },
  { name: "Bus 841 zum Königssee", coords: [START.lngLat, [13.0003, 47.618], [12.9935, 47.605], KOENIGSSEE] },
  {
    name: "Zu Fuß über Ilsank",
    coords: [START.lngLat, [12.99, 47.6262], [12.975, 47.6215], [12.964, 47.6205], [12.948, 47.6105], at("Wimbachbrücke")],
  },
]

/** Bus 846 Hbf → Wimbachbrücke */
export const BUS: LngLat[] = ONWARD[0].coords

/** Watzmann-Überschreitung (geplante Tour laut Angehörigen) */
export const ROUTE: LngLat[] = [
  at("Wimbachbrücke"),
  [12.9335, 47.5985],
  at("Stubenalm"),
  at("Mitterkaseralm"),
  at("Falzalm"),
  at("Watzmannhaus"),
  [12.9252, 47.5665],
  at("Hocheck"),
  at("Mittelspitze"),
  at("Südspitze"),
  [12.908, 47.542],
  [12.899, 47.5435],
  at("Wimbachgrieshütte"),
  [12.9005, 47.566],
  at("Wimbachschloss"),
  [12.9215, 47.5975],
  at("Wimbachbrücke"),
]

/** Weitere mögliche Routen am Watzmann (schematisch, gestrichelt) */
export const ROUTE_VARIANTS: { name: string; coords: LngLat[] }[] = [
  {
    name: "Über Kühroint zum Watzmannhaus",
    coords: [KOENIGSSEE, [12.978, 47.586], [12.966, 47.58], at("Kührointalm"), [12.945, 47.5745], at("Falzalm")],
  },
  { name: "Kleiner Watzmann ab Kühroint", coords: [at("Kührointalm"), [12.9555, 47.568], at("Kleiner Watzmann")] },
  { name: "Wimbachtal bis Wimbachgries", coords: [at("Wimbachbrücke"), [12.9215, 47.5975], at("Wimbachschloss"), [12.9005, 47.566], at("Wimbachgrieshütte")] },
]

/** Von der Alpinen Einsatzgruppe der Polizei bereits abgesucht (vor Alarmierung der Bergwacht) */
export const SEARCHED_AREAS: { id: string; name: string; time: string; how: string; coords: LngLat[] }[] = [
  {
    id: "hbf",
    name: "Bahnhof & Busbahnhof Berchtesgaden",
    time: "20:50 – 21:10",
    how: "Streife, Bahnsteige und Bushaltestellen",
    coords: [[13.0012, 47.6292], [13.0078, 47.6292], [13.0078, 47.6254], [13.0012, 47.6254]],
  },
  {
    id: "wimbach",
    name: "Parkplatz Wimbachbrücke & Wimbachklamm",
    time: "21:10 – 21:40",
    how: "Streife zu Fuß, Parkplatz und Klammweg",
    coords: [[12.9232, 47.6062], [12.9302, 47.6056], [12.9252, 47.5958], [12.9192, 47.5968]],
  },
  {
    id: "koenigssee",
    name: "Königssee, Parkplatz & Seelände",
    time: "21:00 – 21:30",
    how: "Streife, Parkplatz und Bootsanlegestelle",
    coords: [[12.982, 47.5965], [12.9935, 47.5965], [12.9935, 47.5885], [12.982, 47.5885]],
  },
]

/** Startpunkt: was bekannt ist und was offen ist */
export const START_INFO = {
  from: "Berchtesgaden Hbf",
  arrival: "Ankunft mit dem Zug, Uhrzeit unbekannt (letzter Kontakt 06:40 aus dem Zug)",
  means: [
    { label: "Zug", state: "bekannt" },
    { label: "Bus", state: "möglich" },
    { label: "Zu Fuß", state: "möglich" },
    { label: "Auto", state: "nein, kein Auto" },
  ],
}

/** Stammdaten der Hütten (Szenario, Telefonnummern gekürzt) */
export const HUT_INFO: Record<string, { hours: string; owner: string; phone: string }> = {
  Watzmannhaus: { hours: "Ende Mai – Anfang Okt. · jetzt Winterraum", owner: "DAV Sektion München", phone: "08652 ••• 222" },
  Wimbachgrieshütte: { hours: "Mai – Okt. · jetzt Winterraum", owner: "Naturfreunde Berchtesgaden", phone: "08652 ••• 344" },
  Blaueishütte: { hours: "Juni – Okt. · Hüttenwirt heute vor Ort", owner: "DAV Sektion Berchtesgaden", phone: "08657 ••• 271" },
  Kührointalm: { hours: "ganzjährig · Fr – So bis 22 Uhr", owner: "Bayerische Staatsforsten, verpachtet", phone: "08652 ••• 819" },
  Wimbachschloss: { hours: "Mai – Okt. · geschlossen", owner: "Bayerische Staatsforsten, verpachtet", phone: "08657 ••• 154" },
}

export type HutStatus = "offen" | "erreicht" | "hinweis"

export type Hut = { name: string; note: string; status: HutStatus; result?: string }

export const HUTS: Hut[] = [
  { name: "Watzmannhaus", note: "Winterraum, unbewirtschaftet", status: "offen", result: "20:55 Anruf – keine Antwort" },
  { name: "Wimbachgrieshütte", note: "Winterraum", status: "offen", result: "21:02 Anruf – keine Antwort" },
  { name: "Blaueishütte", note: "Hüttenwirt vor Ort", status: "offen", result: "21:05 Anruf – keine Antwort" },
  { name: "Kührointalm", note: "bewirtschaftet bis 22 Uhr", status: "offen" },
  { name: "Wimbachschloss", note: "geschlossen", status: "offen" },
]

export type Force = { name: string; detail: string; state: "bereit" | "unterwegs" | "eingeschränkt" | "läuft" }

export const FORCES: Force[] = [
  { name: "Alpine Einsatzgruppe Polizei", detail: "Einsatzleitung im Vorraum der Wache", state: "bereit" },
  { name: "Polizeihubschrauber", detail: "Handyortung (IMSI) läuft · Wetter wird schlechter", state: "eingeschränkt" },
  { name: "Drohnentrupp (Wärmebild)", detail: "angefordert · Anfahrt ca. 45 min", state: "unterwegs" },
  { name: "Suchtrupps Bergwacht", detail: "Alarmierung Alamos · 9 Rückmeldungen", state: "läuft" },
]

export const MISSION = {
  title: "Vermisstensuche",
  number: "BW-RAM 2026-117",
  lastContact: new Date(2026, 10, 27, 6, 40),
  lastContactText: "WhatsApp an die Mutter aus dem Zug",
  persons: [
    { label: "Mann, 34", detail: "Sohn der Melderin", initials: "M" },
    { label: "Frau, Alter unbekannt", detail: "Freundin", initials: "F" },
  ],
  tour: "Watzmann-Überschreitung",
  arrival: "Zug bis Berchtesgaden Hbf",
}

/* ------------------------------------------------------------- Kräfte & Mittel */

export type Rescuer = { name: string; quals: string[]; me?: boolean }

// Wie Figma „Card/Einsatzkräfte alarmieren“
export const RESCUERS: Rescuer[] = [
  { name: "Manfred Grabner (Ich)", quals: ["EL", "LR", "BR"], me: true },
  { name: "Leon Schneider", quals: ["EL", "LR", "BR"] },
  { name: "Anton Weber", quals: ["LR", "BR"] },
  { name: "Annika Dreyer", quals: ["LR", "BR"] },
  { name: "Anna Beckmann", quals: ["ST", "BR"] },
  { name: "Paul Beck", quals: ["ST", "BR"] },
  { name: "Siegmund Frey", quals: ["ST", "BR"] },
  { name: "Bernd Glockner", quals: ["ST", "BR"] },
  { name: "Simon Schilling", quals: ["BR"] },
  { name: "Martin Frank", quals: ["BR"] },
  { name: "Jasmin Rhein", quals: ["NA"] },
  { name: "Erik Heinrich", quals: ["DP"] },
]

export type Means = { name: string; detail: string; state: string }

export const MEANS: Means[] = [
  { name: "BGW Ramsau 1/1", detail: "Mannschaftstransportwagen · 8 Sitze", state: "Wache" },
  { name: "BGW Ramsau 7/2", detail: "Geländewagen mit Allrad", state: "Wache" },
  { name: "BGW Ramsau 1/2", detail: "Geländewagen mit Allrad", state: "Wache" },
  { name: "BGW Ramsau 1/3", detail: "Kommandofahrzeug", state: "Wache" },
  { name: "Drohne", detail: "Wärmebild · Pilot: E. Heinrich", state: "Wache" },
  { name: "Tankanhänger", detail: "Treibstoff für Fahrzeuge und Aggregat", state: "Wache" },
]

/* ------------------------------------------------------------- Wetterprognose */

type Wind = { speed: number; dirLabel: string }
export type ForecastRow = { time: string; temp: number; wind: Wind | null; gust: Wind | null; snow: number | null }

/** Stationen entlang der geplanten Route; erste Zeile = aktuelle Messung (wie Figma-Tabelle) */
export const FORECAST: { name: string; elevation: number; rows: ForecastRow[] }[] = [
  {
    name: "Watzmanngrat",
    elevation: 2635,
    rows: [
      { time: "jetzt", temp: -0.5, wind: { speed: 37, dirLabel: "W" }, gust: { speed: 56, dirLabel: "W" }, snow: null },
      { time: "23 Uhr", temp: -1.5, wind: { speed: 42, dirLabel: "W" }, gust: { speed: 61, dirLabel: "W" }, snow: 2 },
      { time: "00 Uhr", temp: -2.5, wind: { speed: 48, dirLabel: "W" }, gust: { speed: 68, dirLabel: "W" }, snow: 4 },
      { time: "01 Uhr", temp: -3, wind: { speed: 52, dirLabel: "NW" }, gust: { speed: 74, dirLabel: "NW" }, snow: 6 },
      { time: "03 Uhr", temp: -3.5, wind: { speed: 55, dirLabel: "NW" }, gust: { speed: 78, dirLabel: "NW" }, snow: 9 },
      { time: "06 Uhr", temp: -3, wind: { speed: 46, dirLabel: "NW" }, gust: { speed: 66, dirLabel: "NW" }, snow: 11 },
    ],
  },
  {
    name: "Watzmannhaus",
    elevation: 1928,
    rows: [
      { time: "jetzt", temp: 4.4, wind: { speed: 16, dirLabel: "NW" }, gust: { speed: 34, dirLabel: "N" }, snow: null },
      { time: "23 Uhr", temp: 3, wind: { speed: 20, dirLabel: "NW" }, gust: { speed: 38, dirLabel: "NW" }, snow: null },
      { time: "00 Uhr", temp: 1.5, wind: { speed: 24, dirLabel: "NW" }, gust: { speed: 44, dirLabel: "NW" }, snow: null },
      { time: "01 Uhr", temp: 0.5, wind: { speed: 27, dirLabel: "NW" }, gust: { speed: 47, dirLabel: "NW" }, snow: 1 },
      { time: "03 Uhr", temp: -0.5, wind: { speed: 31, dirLabel: "NW" }, gust: { speed: 52, dirLabel: "NW" }, snow: 3 },
      { time: "06 Uhr", temp: -0.5, wind: { speed: 26, dirLabel: "NW" }, gust: { speed: 45, dirLabel: "NW" }, snow: 4 },
    ],
  },
  {
    name: "Kühroint",
    elevation: 1420,
    rows: [
      { time: "jetzt", temp: 6, wind: { speed: 1, dirLabel: "N" }, gust: { speed: 6, dirLabel: "O" }, snow: null },
      { time: "23 Uhr", temp: 5, wind: { speed: 4, dirLabel: "NW" }, gust: { speed: 12, dirLabel: "NW" }, snow: null },
      { time: "00 Uhr", temp: 4, wind: { speed: 8, dirLabel: "NW" }, gust: { speed: 18, dirLabel: "NW" }, snow: null },
      { time: "01 Uhr", temp: 3, wind: { speed: 11, dirLabel: "NW" }, gust: { speed: 24, dirLabel: "NW" }, snow: null },
      { time: "03 Uhr", temp: 2, wind: { speed: 14, dirLabel: "NW" }, gust: { speed: 28, dirLabel: "NW" }, snow: null },
      { time: "06 Uhr", temp: 2, wind: { speed: 10, dirLabel: "NW" }, gust: { speed: 22, dirLabel: "NW" }, snow: null },
    ],
  },
  {
    name: "Alpelwand",
    elevation: 913,
    rows: [
      { time: "jetzt", temp: 11.6, wind: { speed: 3, dirLabel: "SW" }, gust: { speed: 6, dirLabel: "S" }, snow: 6 },
      { time: "23 Uhr", temp: 10, wind: { speed: 5, dirLabel: "W" }, gust: { speed: 10, dirLabel: "W" }, snow: 6 },
      { time: "00 Uhr", temp: 9, wind: { speed: 7, dirLabel: "W" }, gust: { speed: 14, dirLabel: "W" }, snow: 5 },
      { time: "01 Uhr", temp: 8, wind: { speed: 8, dirLabel: "NW" }, gust: { speed: 16, dirLabel: "NW" }, snow: 5 },
      { time: "03 Uhr", temp: 7, wind: { speed: 9, dirLabel: "NW" }, gust: { speed: 18, dirLabel: "NW" }, snow: 4 },
      { time: "06 Uhr", temp: 6, wind: { speed: 7, dirLabel: "NW" }, gust: { speed: 15, dirLabel: "NW" }, snow: 4 },
    ],
  },
]
