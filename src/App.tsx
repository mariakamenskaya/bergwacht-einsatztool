import { useCallback, useEffect, useState } from "react"
import { NAV, Topbar } from "@/components/topbar"
import { Dashboard } from "@/screens/dashboard"
import { AlarmDialog } from "@/screens/alarm-dialog"
import { MissionMap } from "@/screens/mission-map"
import { ALARM_AT, dayEvents as initialEvents, missingPersonAlarm, type DayEvent } from "@/data/mock"
import { fmtTime, useScenarioClock } from "@/hooks/use-scenario-clock"

type AlarmState = "pending" | "open" | "accepted"

// Direktlinks für Präsentation/Tests: #alarm → Screen 2, #karte → Screen 3
const HASH = typeof window !== "undefined" ? window.location.hash : ""

export default function App() {
  const now = useScenarioClock()
  const [tab, setTab] = useState(HASH === "#karte" ? "karte" : "uebersicht")
  const [alarm, setAlarm] = useState<AlarmState>(HASH === "#karte" ? "accepted" : HASH === "#alarm" ? "open" : "pending")
  const [events, setEvents] = useState<DayEvent[]>(initialEvents)
  const [openedAt, setOpenedAt] = useState(HASH === "#karte" ? "21:48" : "")
  const current = NAV.find((n) => n.id === tab)

  const log = useCallback(
    (text: string) => setEvents((e) => [{ time: fmtTime(now), text }, ...e]),
    [now],
  )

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
    <div className="min-h-screen min-w-[1280px] bg-background">
      <Topbar value={tab} onChange={setTab} />
      {tab === "uebersicht" ? (
        <Dashboard onNavigate={setTab} events={events} />
      ) : tab === "karte" && alarm === "accepted" ? (
        <MissionMap openedAt={openedAt} events={events} onLog={log} />
      ) : (
        <main className="grid min-h-[calc(100vh-56px)] place-items-center">
          <p className="text-sm text-muted-foreground">
            {tab === "karte"
              ? "Kein aktiver Einsatz – die Einsatzkarte öffnet sich über die Alarmierung (Shift + A)"
              : `${current?.label} – folgt im nächsten Schritt`}
          </p>
        </main>
      )}

      <AlarmDialog
        alarm={missingPersonAlarm}
        receivedAt={fmtTime(ALARM_AT)}
        open={alarm === "open"}
        onCallEnded={(s) => log(`Rückruf Melder (Mutter), ${Math.max(1, Math.round(s / 60))} min`)}
        onOpenMission={() => {
          setAlarm("accepted")
          setOpenedAt(fmtTime(now))
          log("Einsatz „Vermisstensuche Watzmann“ eröffnet")
          setTab("karte")
        }}
      />
    </div>
  )
}
