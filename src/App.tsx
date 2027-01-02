import { useCallback, useEffect, useState } from "react"
import { NAV, Topbar } from "@/components/topbar"
import { Dashboard } from "@/screens/dashboard"
import { AlarmDialog } from "@/screens/alarm-dialog"
import { AlarmList, MissionProtocol } from "@/screens/alarms"
import { MissionMap } from "@/screens/mission-map"
import { ALARM_AT, dayEvents as initialEvents, missingPersonAlarm, type DayEvent } from "@/data/mock"
import { callbackDetail, callDetail, openedDetail } from "@/data/event-details"
import { fmtTime, useScenarioClock } from "@/hooks/use-scenario-clock"

type AlarmState = "pending" | "open" | "accepted"

// Direktlinks für Präsentation/Tests: #alarm → Screen 2, #karte → Screen 3
const HASH = typeof window !== "undefined" ? window.location.hash : ""

export default function App() {
  const now = useScenarioClock()
  const [tab, setTab] = useState(HASH === "#karte" ? "karte" : "uebersicht")
  const [alarm, setAlarm] = useState<AlarmState>(HASH === "#karte" ? "accepted" : HASH === "#alarm" ? "open" : "pending")
  const [events, setEvents] = useState<DayEvent[]>(() =>
    HASH === "#karte" ? [{ time: fmtTime(ALARM_AT), text: "Nachalarmierung ILS: Vermisste Person" }, ...initialEvents] : initialEvents,
  )
  /** Unter „Alarmierungen“: Liste oder eine Ebene tiefer das Protokoll des Einsatzes */
  const [protocol, setProtocol] = useState(false)
  // Die Karte bleibt nach dem ersten Öffnen im Hintergrund bestehen: Rückmeldungen laufen weiter ein,
  // und beim Zurückkehren stehen Ausschnitt, Tab und Hinweise noch wie zuvor
  const mapVisible = tab === "karte" && alarm === "accepted"
  const [mapOpened, setMapOpened] = useState(mapVisible)
  if (mapVisible && !mapOpened) setMapOpened(true)
  const dayEvents = events.filter((e) => !e.protocolOnly)
  const navigate = (t: string) => {
    setProtocol(false)
    setTab(t)
  }
  const current = NAV.find((n) => n.id === tab)

  const log = useCallback(
    (text: string, more?: Partial<DayEvent>) => setEvents((e) => [{ time: fmtTime(alarm === "accepted" && now < ALARM_AT ? ALARM_AT : now), text, ...more }, ...e]),
    [now, alarm],
  )

  // Beim Seitenwechsel immer oben beginnen
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [tab, protocol])

  // Szenario: Nachalarmierung der ILS um 21:48
  useEffect(() => {
    if (alarm === "pending" && now >= ALARM_AT) {
      setAlarm("open")
      setEvents((e) => [{ time: fmtTime(ALARM_AT), text: "Nachalarmierung ILS: Vermisste Person" }, ...e])
    }
  }, [now, alarm])

  // Prototyp-Hilfe: Shift + A löst die Alarmierung erneut aus
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.shiftKey && e.key.toLowerCase() === "a") {
        setTab("uebersicht")
        setAlarm("open")
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  return (
    <div className="min-h-dvh bg-background lg:h-dvh lg:overflow-hidden">
      <Topbar value={tab} onChange={navigate} />
      {tab === "uebersicht" ? (
        <Dashboard onNavigate={navigate} events={dayEvents} />
      ) : tab === "alarmierungen" && alarm === "accepted" ? (
        protocol ? (
          <MissionProtocol events={events} onBack={() => setProtocol(false)} onCall={(name) => log(`Anruf: ${name}`, callDetail(name))} />
        ) : (
          <AlarmList onOpen={() => setProtocol(true)} />
        )
      ) : mapVisible ? null : (
        <main className="grid min-h-[calc(100dvh-56px)] place-items-center px-4 text-center">
          <p className="text-sm text-muted-foreground">
            {tab === "karte"
              ? "Kein aktiver Einsatz – die Einsatzkarte öffnet sich über die Alarmierung (Shift + A)"
              : `${current?.label} – folgt im nächsten Schritt`}
          </p>
        </main>
      )}

      {mapOpened && (
        <div className={mapVisible ? undefined : "invisible fixed inset-x-0 top-14 -z-10"} inert={!mapVisible}>
          <MissionMap
            events={events}
            onLog={log}
            onOpenProtocol={() => {
              setProtocol(true)
              setTab("alarmierungen")
            }}
          />
        </div>
      )}

      <AlarmDialog
        alarm={missingPersonAlarm}
        receivedAt={fmtTime(ALARM_AT)}
        open={alarm === "open"}
        onCallEnded={(s) => {
          const min = Math.max(1, Math.round(s / 60))
          log(`Rückruf Melder (Mutter), ${min} min`, callbackDetail(min))
        }}
        onOpenMission={() => {
          setAlarm("accepted")
          log("Einsatz „Vermisstensuche Watzmann“ eröffnet", openedDetail())
          setTab("karte")
        }}
      />
    </div>
  )
}
