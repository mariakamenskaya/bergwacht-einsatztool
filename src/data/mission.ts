import type { LngLat, NamedPlace } from "@/lib/geo"
import { missingPersonAlarm, type DayEvent, type EventDetail } from "@/data/mock"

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
  { name: "Watzmannhaus", gen: "des Watzmannhauses", lngLat: [12.9338, 47.5708], elevation: 1930, kind: "Hütte" },
  { name: "Hocheck", gen: "des Hochecks", lngLat: [12.9239, 47.5611], elevation: 2651, kind: "Gipfel" },
  { name: "Mittelspitze", gen: "der Mittelspitze", lngLat: [12.9225, 47.5542], elevation: 2713, kind: "Gipfel" },
  { name: "Südspitze", gen: "der Südspitze", lngLat: [12.9167, 47.5469], elevation: 2712, kind: "Gipfel" },
  { name: "Kleiner Watzmann", gen: "des Kleinen Watzmanns", lngLat: [12.9536, 47.5606], elevation: 2307, kind: "Gipfel" },
  { name: "Wimbachgrieshütte", gen: "der Wimbachgrieshütte", lngLat: [12.8936, 47.5508], elevation: 1327, kind: "Hütte" },
  { name: "Wimbachschloss", gen: "des Wimbachschlosses", lngLat: [12.9083, 47.5776], elevation: 937, kind: "Hütte" },
  { name: "Kührointalm", gen: "der Kührointalm", lngLat: [12.9612, 47.5708], elevation: 1420, kind: "Hütte" },
  { name: "Blaueishütte", gen: "der Blaueishütte", lngLat: [12.8642, 47.5803], elevation: 1680, kind: "Hütte" },
  { name: "Hochkalter", gen: "des Hochkalters", lngLat: [12.8661, 47.5694], elevation: 2607, kind: "Gipfel" },
  { name: "St. Bartholomä", gen: "von St. Bartholomä", lngLat: [12.9686, 47.5469], elevation: 604, kind: "Ort" },
]

const at = (name: string): LngLat => PLACES.find((p) => p.name === name)!.lngLat

const KOENIGSSEE: LngLat = [12.9878, 47.5917]

export type Person = { name: string; initials: string; detail: string; phone: string }

const AEG_LEAD: Person = { name: "Wagner, Rudolf", initials: "WR", detail: "Leiter der alpinen Polizeieinsatzgruppe", phone: "+49 169 1234567" }

export type PossibleRoute = {
  id: string
  name: string
  /** anreise = Weg ab dem Hbf bis zum Ausgangspunkt, tour = Weg am Berg */
  kind: "anreise" | "tour"
  /** Einschätzung in Prozent (Beispielwerte), je Abschnitt zusammen 100 */
  probability: number
  course: string
  pro: string
  contra: string
  coords: LngLat[]
}

/** Mögliche Wege der Vermissten. Was sie wirklich gegangen sind, ist unbekannt. Verläufe schematisch. */
export const POSSIBLE_ROUTES: PossibleRoute[] = [
  {
    id: "bus-846",
    name: "Bus 846 zur Wimbachbrücke",
    kind: "anreise",
    probability: 65,
    course: "Berchtesgaden Hbf – Ilsank – Wimbachbrücke",
    pro: "Endet am Ausgangspunkt der Watzmann-Überschreitung",
    contra: "Parkplatz Wimbachbrücke und Klamm bereits abgesucht",
    coords: [START.lngLat, [12.986, 47.63], at("Ilsank"), [12.945, 47.614], at("Wimbachbrücke")],
  },
  {
    id: "bus-841",
    name: "Bus 841 zum Königssee",
    kind: "anreise",
    probability: 25,
    course: "Berchtesgaden Hbf – Königssee",
    pro: "Ausgangspunkt für den Weg über Kühroint",
    contra: "Parkplatz und Seelände Königssee bereits abgesucht",
    coords: [START.lngLat, [13.0003, 47.618], [12.9935, 47.605], KOENIGSSEE],
  },
  {
    id: "fuss-ilsank",
    name: "Zu Fuß über Ilsank",
    kind: "anreise",
    probability: 10,
    course: "Berchtesgaden Hbf – Ilsank – Wimbachbrücke",
    pro: "Kein Auto vorhanden, zu Fuß möglich",
    contra: "Bus fährt zum selben Ziel",
    coords: [START.lngLat, [12.99, 47.6262], [12.975, 47.6215], [12.964, 47.6205], [12.948, 47.6105], at("Wimbachbrücke")],
  },
  {
    id: "ueberschreitung",
    name: "Watzmann-Überschreitung",
    kind: "tour",
    probability: 60,
    course: "Wimbachbrücke – Watzmannhaus – Hocheck – Mittelspitze – Südspitze – Wimbachgries – Wimbachbrücke",
    pro: "Gewünschte Tour laut Angehörigen",
    contra: "Genaue Route nicht bekannt",
    coords: [
      at("Wimbachbrücke"),
      [12.9335, 47.5985],
      at("Stubenalm"),
      at("Mitterkaseralm"),
      at("Falzalm"),
      at("Watzmannhaus"),
      [12.929, 47.5657],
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
    ],
  },
  {
    id: "kuehroint",
    name: "Über Kühroint zum Watzmannhaus",
    kind: "tour",
    probability: 20,
    course: "Königssee – Kührointalm – Falzalm",
    pro: "Zugang zum Watzmannhaus vom Königssee aus",
    contra: "Kührointalm erreicht, beide wurden nicht gesehen",
    coords: [KOENIGSSEE, [12.978, 47.586], [12.968, 47.577], at("Kührointalm"), [12.945, 47.5745], at("Falzalm")],
  },
  {
    id: "wimbachtal",
    name: "Wimbachtal bis Wimbachgries",
    kind: "tour",
    probability: 15,
    course: "Wimbachbrücke – Wimbachschloss – Wimbachgrieshütte",
    pro: "Talweg, zugleich Abstieg der Überschreitung",
    contra: "Wimbachschloss erreicht, beide wurden nicht gesehen",
    coords: [at("Wimbachbrücke"), [12.9215, 47.5975], at("Wimbachschloss"), [12.9005, 47.566], at("Wimbachgrieshütte")],
  },
  {
    id: "kleiner-watzmann",
    name: "Kleiner Watzmann ab Kühroint",
    kind: "tour",
    probability: 5,
    course: "Kührointalm – Kleiner Watzmann",
    pro: "Zweigt vom Weg über Kühroint ab",
    contra: "Von den Angehörigen nicht genannt",
    coords: [at("Kührointalm"), [12.9555, 47.568], at("Kleiner Watzmann")],
  },
]

/** Von der Alpinen Einsatzgruppe der Polizei (AEG) bereits abgesucht, vor Alarmierung der Bergwacht */
export const SEARCHED_AREAS: {
  id: string
  name: string
  /** Kürzel der Gruppe auf der Karte und wo es am Rand der Fläche sitzt (Figma „3. Karte“) */
  code: string
  codeAt: LngLat
  codeOffset: [number, number]
  by: string
  lead: Person
  time: string
  how: string
  coords: LngLat[]
}[] = [
  {
    id: "hbf",
    name: "Bahnhof & Busbahnhof Berchtesgaden",
    codeAt: [13.0078, 47.6254],
    codeOffset: [3, 4],
    time: "20:50 – 21:10",
    how: "Streife, Bahnsteige und Bushaltestellen",
    coords: [[13.0012, 47.6292], [13.0078, 47.6292], [13.0078, 47.6254], [13.0012, 47.6254]] as LngLat[],
  },
  {
    id: "wimbach",
    name: "Parkplatz Wimbachbrücke & Wimbachklamm",
    codeAt: [12.9221, 47.6037],
    codeOffset: [-10, 0],
    time: "21:10 – 21:40",
    how: "Streife zu Fuß, Parkplatz und Klammweg",
    coords: [[12.9232, 47.6062], [12.9302, 47.6056], [12.9252, 47.5958], [12.9192, 47.5968]] as LngLat[],
  },
  {
    id: "koenigssee",
    name: "Königssee, Parkplatz & Seelände",
    codeAt: [12.982, 47.5955],
    codeOffset: [-2, 0],
    time: "21:00 – 21:30",
    how: "Streife, Parkplatz und Bootsanlegestelle",
    coords: [[12.982, 47.5965], [12.9935, 47.5965], [12.9935, 47.5885], [12.982, 47.5885]] as LngLat[],
  },
].map((a) => ({ ...a, codeAt: a.codeAt as LngLat, codeOffset: a.codeOffset as [number, number], code: "AEG", by: "Alpine Einsatzgruppe der Polizei (AEG)", lead: AEG_LEAD }))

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

/**
 * Steckbrief der Hütten. Namen, Nummern und Öffnungszeiten sind Beispieldaten.
 * Defibrillatoren wie in OpenStreetMap eingetragen (Ebene „AED“), Koordinaten aus PLACES.
 */
export const HUT_INFO: Record<string, { host: string; phone: string; hours: string; equipment: string }> = {
  Watzmannhaus: { host: "Lukas Aigner", phone: "+49 172 1234567", hours: "Ende Mai – Anfang Okt., aktuell geschlossen", equipment: "Defibrillator (AED), Winterraum, Hubschrauber-Landeplatz" },
  Wimbachgrieshütte: { host: "Petra Hallinger", phone: "+49 173 1234567", hours: "Mai – Okt., aktuell geschlossen", equipment: "Winterraum, kein Defibrillator bekannt" },
  Blaueishütte: { host: "Thomas Resch", phone: "+49 174 1234567", hours: "Juni – Okt., aktuell geschlossen", equipment: "Kein Defibrillator bekannt" },
  Kührointalm: { host: "Katharina Moser", phone: "+49 175 1234567", hours: "Mai – Okt., aktuell geschlossen", equipment: "Defibrillator (AED), Hubschrauber-Landeplatz" },
  Wimbachschloss: { host: "Georg Brandner", phone: "+49 176 1234567", hours: "Mai – Okt., aktuell geschlossen", equipment: "Kein Defibrillator bekannt" },
}

export type HutStatus = "offen" | "erreicht"

export type Hut = { name: string; status: HutStatus; result: string }

// Wie Figma „Einsatzfenster / Hütten“
export const HUTS: Hut[] = [
  { name: "Watzmannhaus", status: "offen", result: "20:55 Anruf – keine Antwort" },
  { name: "Wimbachgrieshütte", status: "offen", result: "21:02 Anruf – keine Antwort" },
  { name: "Blaueishütte", status: "offen", result: "21:05 Anruf – keine Antwort" },
  { name: "Kührointalm", status: "erreicht", result: "21:07 Anruf – erreicht, kein Hinweis" },
  { name: "Wimbachschloss", status: "erreicht", result: "21:15 Anruf – erreicht, kein Hinweis" },
]

export const MISSION = {
  title: "Vermisstensuche",
  number: "BW-RAM 2026-117",
  lastContact: new Date(2026, 10, 27, 6, 40),
  lastContactText: "WhatsApp an die Mutter aus dem Zug",
  alarmedBy: AEG_LEAD,
  reporter: { name: "Koch, Renate (59)", initials: "KR", detail: "Mutter eines der Vermissten", phone: "+49 185 1234567" } as Person,
  persons: [
    { name: "Koch, Martin (34)", initials: "KM", detail: "Sohn der Melderin", phone: "+49 178 1234567" },
    { name: "Lehmann, Anna (35)", initials: "LA", detail: "Freundin", phone: "+49 156 1234567" },
  ] as Person[],
  tour: "Watzmann-Überschreitung",
  arrival: "Zug bis Berchtesgaden Hbf",
  tourNotes: ["Anreise: Zug bis Berchtesgaden Hbf", "Genaue Route nicht bekannt"],
  hints: ["Foto vom Vermissten vorhanden.", "AEG bereits Flächen abgesucht (siehe Karte)."],
}

/* ------------------------------------------------------------- Kräfte & Mittel */

export type AlarmStatus = "alarmiert" | "komme" | "abgesagt"
export type Rescuer = { name: string; quals: string[] }

/** Text im Tooltip zum Statuspunkt */
export const replyText = (status: AlarmStatus, reply?: string) =>
  status === "alarmiert" ? "Alarmiert. Noch keine Rückmeldung" : status === "abgesagt" ? "Abgesagt" : reply ? `Kommt ${reply}` : "Kommt"

export type DutyMember = Rescuer & {
  status: AlarmStatus
  /** Rückmeldung „Kommt …“ wie in Figma „Einsatzfenster/ Kräfte V3“ */
  reply?: string
  /** Standort über die Smartphone-App (Beispielposition auf der Anfahrt) */
  position?: LngLat
  /** Rückmeldung trifft erst nach dem Öffnen des Tabs „Kräfte“ ein (simuliert) */
  later?: { status: AlarmStatus; after: number }
}

/** Dienstmannschaft: bereits alarmiert (wie Figma „Einsatzfenster/ Kräfte V6“) */
export const DUTY_TEAM: DutyMember[] = [
  { name: "Beckmann, Anna", quals: ["ST", "BR"], status: "alarmiert" },
  { name: "Dreyer, Annika", quals: ["LR", "BR"], status: "alarmiert", later: { status: "komme", after: 2000 }, reply: "in 15 Minuten", position: [12.97664, 47.63519] },
  { name: "Groß, Frieda", quals: ["DP"], status: "alarmiert", later: { status: "abgesagt", after: 2000 } },
  { name: "Heinrich, Erik", quals: ["DP"], status: "komme", reply: "in 10 Minuten zur Wache", position: [12.9507, 47.61413] },
  { name: "Punz, Andreas (Ich)", quals: ["EL", "LR", "BR"], status: "komme" },
  { name: "Schneider, Leon", quals: ["EL", "LR", "BR"], status: "alarmiert", later: { status: "komme", after: 4000 }, reply: "in 15 Minuten", position: [12.9784, 47.61064] },
  { name: "Weber, Anton", quals: ["LR", "BR"], status: "alarmiert" },
]

/** Bergrettungswache Ramsau (Lage aus dem QGIS-Projekt) */
export const STATION: { name: string; lngLat: LngLat } = { name: "Bergwacht Ramsau", lngLat: [12.9097, 47.6058] }

/** Lage der Wetterstationen aus dem Dashboard */
export const WEATHER_POSITIONS: Record<string, LngLat> = {
  Watzmanngrat: at("Hocheck"),
  Watzmannhaus: at("Watzmannhaus"),
  Blaueis: at("Blaueishütte"),
  Kühroint: at("Kührointalm"),
  Alpelwand: [12.9074, 47.5798],
  Hintersee: [12.8541, 47.607],
}

/** Weitere Bergwachtmitglieder, werden gemeinsam nachalarmiert */
export const MEMBERS: Rescuer[] = [
  { name: "Bachmann, Noah", quals: ["EL", "BR"] },
  { name: "Barth, Mara", quals: ["BR"] },
  { name: "Bayer, Moris", quals: ["LR", "BR"] },
  { name: "Berger, Florentine", quals: ["LR", "BR"] },
  { name: "Braun, Christofer", quals: ["BR"] },
  { name: "Fink, Anne", quals: ["EL", "LR", "BR"] },
  { name: "Franke, Gerald", quals: ["LR", "BR"] },
  { name: "Herzog, Maximilian", quals: ["BR"] },
  { name: "Koch, Rafael", quals: ["EL", "LR", "BR"] },
  { name: "Kraft, Tanja", quals: ["LR", "BR"] },
  { name: "Meier, Jürgen", quals: ["BR"] },
  { name: "Pohl, Nils", quals: ["ST", "BR"] },
  { name: "Roth, Konrad", quals: ["BR"] },
  { name: "Scherer, Maribell", quals: ["ST", "BR"] },
  { name: "Schilling, Jacob", quals: ["LR", "BR"] },
  { name: "Schmitt, Karolina", quals: ["LR", "BR"] },
  { name: "Schreiber, Marlon", quals: ["BA"] },
  { name: "Schulze, Paskal", quals: ["LR", "BR"] },
  { name: "Vogt, Christina", quals: ["BR"] },
  { name: "Ziegler, Lennart", quals: ["BA", "BR"] },
]

export type VehicleKind = "bus" | "pinzgauer" | "gelaende" | "kommando" | "drohne" | "anhaenger"
export type Means = {
  name: string
  detail: string
  state: string
  /** Illustration in der Liste */
  kind: VehicleKind
  /** Eingeteilte Person aus der Dienstmannschaft, Funkrufname und Nummer (Beispieldaten) */
  driver: { role: string; name: string; radio: string; phone: string }
}

const driver = (name: string, radio: string, phone: string, role = "Fahrer*in") => ({ role, name, radio: `Bergwacht Ramsau ${radio}`, phone })

export const MEANS: Means[] = [
  { name: "BGW Ramsau 1/1", detail: "Transportwagen, 8 Sitze", state: "Wache", kind: "bus", driver: driver("Anton Weber", "1/1", "+49 160 1234567") },
  { name: "BGW Ramsau 7/2", detail: "Geländewagen mit Allrad", state: "Wache", kind: "pinzgauer", driver: driver("Annika Dreyer", "7/2", "+49 162 1234567") },
  { name: "BGW Ramsau 1/2", detail: "Geländewagen mit Allrad", state: "Wache", kind: "gelaende", driver: driver("Leon Schneider", "1/2", "+49 163 1234567") },
  { name: "BGW Ramsau 1/3", detail: "Kommandofahrzeug", state: "Wache", kind: "kommando", driver: driver("Andreas Punz", "1/3", "+49 170 1234567") },
  { name: "Drohne", detail: "Drohne", state: "Wache", kind: "drohne", driver: driver("Erik Heinrich", "Drohne", "+49 171 1234567", "Pilot*in") },
  { name: "Tankanhänger", detail: "Treibstoff für Helikopter", state: "Wache", kind: "anhaenger", driver: driver("Anna Beckmann", "Anhänger", "+49 177 1234567") },
]
/** Fahrzeuge, deren Standort die Ebene „Retter-Standorte“ zeigt */
export const isVehicle = (m: Means) => m.kind !== "drohne" && m.kind !== "anhaenger"

/* ------------------------------------------------------- Nachalarmierung */

/** Textbausteine der SMS; die mit „an“ stehen beim Öffnen schon im Text */
export const SMS_BLOCKS: { label: string; text: string }[] = [
  { label: "Einsatz", text: "Vermisstensuche im Watzmann-Gebiet, 2 Personen." },
  { label: "Treffpunkt Wache", text: "Treffpunkt: Bergrettungswache Ramsau." },
  { label: "Rückmeldung", text: "Bitte mit Ja oder Nein antworten." },
  { label: "Ankunftszeit", text: "Bitte Ankunftszeit mitteilen." },
  { label: "Nachtsuche", text: "Ausrüstung für Nachtsuche mitbringen." },
]

/** Antworten auf die SMS (simuliert); wer fehlt, hat noch nicht geantwortet */
export const SMS_REPLIES: Record<string, { status: AlarmStatus; reply?: string; text: string }> = {
  "Bachmann, Noah": { status: "komme", reply: "in 20 Minuten", text: "Ja, bin in 20 Minuten da." },
  "Barth, Mara": { status: "komme", reply: "in 15 Minuten", text: "Ja, 15 Minuten." },
  "Bayer, Moris": { status: "abgesagt", text: "Nein, bin nicht in der Nähe." },
  "Braun, Christofer": { status: "komme", reply: "in 30 Minuten", text: "Ja, brauche 30 Minuten." },
  "Fink, Anne": { status: "komme", reply: "in 10 Minuten", text: "Ja, bin in 10 Minuten da." },
  "Franke, Gerald": { status: "komme", text: "Ja." },
  "Koch, Rafael": { status: "komme", reply: "in 25 Minuten", text: "Ja, in 25 Minuten." },
  "Kraft, Tanja": { status: "abgesagt", text: "Nein, bin krank." },
  "Meier, Jürgen": { status: "komme", reply: "in 20 Minuten", text: "Ja, 20 Minuten." },
  "Roth, Konrad": { status: "komme", reply: "in 15 Minuten", text: "Ja, bin in 15 Minuten da." },
  "Scherer, Maribell": { status: "komme", reply: "in 20 Minuten", text: "Ja, in 20 Minuten." },
  "Schilling, Jacob": { status: "abgesagt", text: "Nein, heute nicht möglich." },
  "Schreiber, Marlon": { status: "komme", reply: "in 30 Minuten", text: "Ja, in 30 Minuten." },
  "Schulze, Paskal": { status: "komme", text: "Ja, fahre los." },
  "Vogt, Christina": { status: "komme", reply: "in 15 Minuten", text: "Ja, 15 Minuten." },
}

/* ------------------------------------------------------------- Verlauf */

const REPORTER_FACT = { label: "Melder", value: [`${MISSION.reporter.name}, Mutter`, MISSION.reporter.phone] }

/** Angaben zum Einsatz, gehören zur Meldung der ILS */
export const MISSION_FACTS: EventDetail["facts"] = missingPersonAlarm.facts.map((f) => (f.label === "Melder" ? REPORTER_FACT : f))

/** Auslösende Meldung der ILS (Button „Einsatzdetails“) */
export const ALARM_EVENT: DayEvent = {
  time: "21:48",
  text: "Nachalarmierung ILS: Vermisste Person",
  detail: { title: missingPersonAlarm.type, message: missingPersonAlarm.message, facts: MISSION_FACTS },
}

/** Vorgeschichte vor der Alarmierung (Polizei / Angehörige) */
export const HISTORY: DayEvent[] = [
  {
    time: "21:05",
    text: "Polizei erreicht keine Hütte entlang der Route",
    detail: {
      title: "Hütten nicht erreicht",
      source: "Alpine Einsatzgruppe Polizei",
      message: "Anrufe bei den Hütten entlang der Route: Watzmannhaus, Wimbachgrieshütte und Blaueishütte haben nicht geantwortet.",
      summary: true,
      facts: [
        { label: "Nicht erreicht", value: HUTS.slice(0, 3).map((h) => `${h.name}, ${h.result.replace(" Anruf –", " Uhr,")}`) },
        { label: "Später erreicht", value: HUTS.slice(3).map((h) => `${h.name}, ${h.result.replace(" Anruf –", " Uhr,")}`) },
      ],
    },
  },
  {
    time: "20:55",
    text: "Alpine Einsatzgruppe übernimmt, ruft Hütten an",
    detail: {
      title: "Übernahme durch die AEG",
      source: "Alpine Einsatzgruppe Polizei",
      message: "Die Alpine Einsatzgruppe der Polizei übernimmt die Suche und ruft die Hütten entlang der vermuteten Route an.",
      summary: true,
      facts: [
        { label: "Kontakt", value: [`${MISSION.alarmedBy.name}, ${MISSION.alarmedBy.detail}`, MISSION.alarmedBy.phone] },
        { label: "Hütten", value: HUTS.map((h) => h.name) },
        { label: "Abgesucht", value: SEARCHED_AREAS.map((a) => `${a.name}, ${a.time} Uhr`) },
      ],
    },
  },
  {
    time: "20:30",
    text: "Mutter meldet beide bei der Polizei als vermisst",
    detail: {
      title: "Vermisstenmeldung",
      source: "Polizei",
      message: "Die Mutter meldet ihren Sohn (34) und seine Freundin als vermisst. Beide sind von der Watzmann-Überschreitung nicht zurückgekehrt.",
      summary: true,
      facts: [
        { label: "Melderin", value: [MISSION.reporter.name, MISSION.reporter.phone] },
        { label: "Vermisste", value: MISSION.persons.map((p) => `${p.name}, ${p.phone}`) },
        { label: "Geplante Tour", value: [MISSION.tour, "Genaue Route nicht bekannt"] },
        { label: "Anreise", value: MISSION.arrival },
      ],
    },
  },
  {
    time: "06:40",
    text: "Letzter Kontakt: WhatsApp an die Mutter aus dem Zug",
    detail: {
      title: "Letzter Kontakt",
      source: "Angabe der Melderin",
      message: "Letzte Nachricht des Sohnes per WhatsApp an die Mutter, geschrieben aus dem Zug nach Berchtesgaden.",
      summary: true,
      facts: [
        { label: "Von", value: [MISSION.persons[0].name, MISSION.persons[0].phone] },
        { label: "An", value: [MISSION.reporter.name, MISSION.reporter.phone] },
        { label: "Anreise", value: MISSION.arrival },
      ],
    },
  },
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
      { time: "23 Uhr", temp: -1.5, wind: { speed: 42, dirLabel: "W" }, gust: { speed: 61, dirLabel: "W" }, snow: null },
      { time: "00 Uhr", temp: -2.5, wind: { speed: 48, dirLabel: "W" }, gust: { speed: 68, dirLabel: "W" }, snow: null },
      { time: "01 Uhr", temp: -3, wind: { speed: 52, dirLabel: "NW" }, gust: { speed: 74, dirLabel: "NW" }, snow: null },
      { time: "03 Uhr", temp: -3.5, wind: { speed: 55, dirLabel: "NW" }, gust: { speed: 78, dirLabel: "NW" }, snow: null },
      { time: "06 Uhr", temp: -3, wind: { speed: 46, dirLabel: "NW" }, gust: { speed: 66, dirLabel: "NW" }, snow: null },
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
