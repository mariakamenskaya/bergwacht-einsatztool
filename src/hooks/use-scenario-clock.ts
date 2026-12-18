import { useEffect, useState } from "react"
import { SCENARIO_START } from "@/data/mock"

const bootedAt = Date.now()

/** Szenariozeit: startet bei SCENARIO_START und läuft in Echtzeit weiter. */
export function useScenarioClock() {
  const [now, setNow] = useState(() => new Date(SCENARIO_START))
  useEffect(() => {
    const tick = () => setNow(new Date(SCENARIO_START.getTime() + (Date.now() - bootedAt)))
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [])
  return now
}

export const fmtTime = (d: Date) =>
  d.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })

export const fmtDate = (d: Date) =>
  d.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
