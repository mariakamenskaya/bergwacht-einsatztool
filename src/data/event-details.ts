import { HUT_INFO, MEANS, MEMBERS, MISSION, PLACES, SMS_REPLIES } from "@/data/mission"
import type { DayEvent, EventDetail } from "@/data/mock"
import { describe, fmtLatLon, fmtUtm, type LngLat } from "@/lib/geo"

/**
 * Ausführliche Fassung der Einträge im Verlauf: Ein Klick auf die Meldung zeigt genau diese Angaben.
 * Es steht nur darin, was im Einsatz bekannt ist.
 */
const SOURCE = "Einsatzleitung"
const detail = (title: string, message: string, facts: EventDetail["facts"]): Partial<DayEvent> => ({
  detail: { title, source: SOURCE, message, facts, summary: true },
})

const position = (p: LngLat): EventDetail["facts"] => [
  { label: "Lage", value: describe(p, PLACES) },
  { label: "UTM", value: fmtUtm(p[1], p[0]) },
  { label: "Koordinaten", value: fmtLatLon(p[1], p[0]) },
]

/** Nummer und Rolle zu einem angerufenen Kontakt */
function contact(name: string): { role: string; phone: string } | null {
  const person = [MISSION.reporter, MISSION.alarmedBy, ...MISSION.persons].find((p) => p.name === name)
  if (person) return { role: person.detail, phone: person.phone }
  if (HUT_INFO[name]) return { role: `Hütte, Hüttenwirt*in ${HUT_INFO[name].host}`, phone: HUT_INFO[name].phone }
  const means = MEANS.find((m) => m.driver.name === name)
  return means ? { role: `${means.driver.role} ${means.name}`, phone: means.driver.phone } : null
}

export const callDetail = (name: string) => {
  const c = contact(name)
  return detail("Anruf", `Anruf bei ${name} aus der Einsatzkarte.`, [
    { label: "Kontakt", value: name },
    ...(c ? [{ label: "Funktion", value: c.role }, { label: "Telefon", value: [c.phone] }] : []),
  ])
}

export const callbackDetail = (minutes: number) =>
  detail("Rückruf an die Melderin", "Die Einsatzleitung hat die Mutter zurückgerufen.", [
    { label: "Kontakt", value: [MISSION.reporter.name, MISSION.reporter.phone] },
    { label: "Dauer", value: `${minutes} min` },
  ])

export const openedDetail = () =>
  detail("Einsatz eröffnet", "Die Einsatzleitung hat die Nachalarmierung der ILS angenommen und den Einsatz eröffnet.", [
    { label: "Einsatz", value: `${MISSION.title} ${MISSION.number}` },
    { label: "Einsatzleitung", value: "Punz, Andreas" },
    { label: "Vermisste", value: MISSION.persons.map((p) => p.name) },
    { label: "Geplante Tour", value: MISSION.tour },
  ])

export const pinDetail = (label: string, p: LngLat, removed = false) =>
  detail(removed ? "Hinweis gelöscht" : "Hinweis gesetzt", `${label} wurde ${removed ? "von der Karte gelöscht" : "auf der Karte gesetzt"}.`, position(p))

export const coordinateDetail = (p: LngLat, format: string, note?: string) =>
  detail("Koordinate eingegeben", "Eine Koordinate wurde in der Suche eingegeben und auf der Karte angezeigt.", [
    { label: "Eingabe", value: format },
    ...(note ? [{ label: "Korrektur", value: note }] : []),
    ...position(p),
  ])

export const repliesDetail = () => {
  const of = (status: string) => MEMBERS.filter((m) => (SMS_REPLIES[m.name]?.status ?? "alarmiert") === status).map((m) => m.name)
  const coming = of("komme")
  const declined = of("abgesagt")
  const open = of("alarmiert")
  return detail("Rückmeldungen zur Nachalarmierung", `${coming.length} Mitglieder kommen, ${declined.length} haben abgesagt, ${open.length} haben noch nicht geantwortet.`, [
    { label: `Kommen (${coming.length})`, value: coming.map((n) => `${n}${SMS_REPLIES[n].reply ? `, ${SMS_REPLIES[n].reply}` : ""}`) },
    { label: `Abgesagt (${declined.length})`, value: declined.map((n) => `${n}: „${SMS_REPLIES[n].text}“`) },
    { label: `Offen (${open.length})`, value: open },
  ])
}
