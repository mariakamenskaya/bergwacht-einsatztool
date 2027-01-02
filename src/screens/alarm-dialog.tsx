import { useEffect, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import type { Alarm } from "@/data/mock"
import { cn } from "@/lib/utils"

type Props = {
  alarm: Alarm
  receivedAt: string
  open: boolean
  onOpenMission: () => void
  onCallEnded: (seconds: number) => void
}

type CallState = { phase: "idle" } | { phase: "dialing" } | { phase: "live"; since: number }

/**
 * Screen 2 – Nachalarmierung durch die ILS.
 * Bewusst hell (auch im Dark Mode), damit die Meldung sofort heraussticht.
 * Lässt sich nicht wegklicken: Der Einsatzleiter muss eine Aktion wählen.
 */
export function AlarmDialog({ alarm, receivedAt, open, onOpenMission, onCallEnded }: Props) {
  const [call, setCall] = useState<CallState>({ phase: "idle" })
  const [, tick] = useState(0)

  useEffect(() => {
    if (call.phase === "dialing") {
      const t = setTimeout(() => setCall({ phase: "live", since: Date.now() }), 2200)
      return () => clearTimeout(t)
    }
    if (call.phase === "live") {
      const t = setInterval(() => tick((n) => n + 1), 1000)
      return () => clearInterval(t)
    }
  }, [call])

  const elapsed = call.phase === "live" ? Math.floor((Date.now() - call.since) / 1000) : 0

  const hangUp = () => {
    if (call.phase === "live") onCallEnded(elapsed)
    setCall({ phase: "idle" })
  }

  return (
    <Dialog open={open} disablePointerDismissal>
      <DialogContent
        showCloseButton={false}
        overlayClassName="bg-[#0a0a0acc] supports-backdrop-filter:backdrop-blur-[2px]"
        className="light max-h-[calc(100dvh-2rem)] w-[700px] gap-10 overflow-y-auto rounded-[10px] bg-card px-6 py-4 text-foreground shadow-2xl ring-1 ring-border sm:max-w-[min(700px,calc(100%-2rem))]"
        // Escape soll die Alarmierung nicht schließen
        onKeyDown={(e) => e.key === "Escape" && e.stopPropagation()}
      >
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2 rounded-[10px] bg-alarm px-4 py-3 text-white">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-white/80" />
              <span className="relative inline-flex size-2 rounded-full bg-white" />
            </span>
            <DialogTitle className="text-sm leading-5 font-semibold">{alarm.type}</DialogTitle>
            <span className="ml-auto text-xs leading-4 text-white/85 tabular-nums">
              {receivedAt}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {alarm.keywords.map((k) => (
              <Badge key={k} variant="secondary" className="h-7 px-3">
                {k}
              </Badge>
            ))}
          </div>
        </div>

        <div className="-mt-4 flex flex-col gap-7">
          <DialogDescription
            render={<blockquote />}
            className="rounded-lg bg-muted px-3 py-2.5 text-sm leading-5 text-foreground"
          >
            „{alarm.message}“
          </DialogDescription>

          <dl className="grid grid-cols-[130px_1fr] gap-x-3 gap-y-3 text-sm leading-5">
            {alarm.facts.map((f) => (
              <div key={f.label} className="contents">
                <dt className="text-muted-foreground">{f.label}</dt>
                <dd className={cn("font-medium", f.muted && "text-muted-foreground")}>
                  {Array.isArray(f.value) ? f.value.map((l) => <p key={l}>{l}</p>) : f.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Button size="lg" className="h-9 rounded-[10px] px-2.5" onClick={onOpenMission} autoFocus>
            Einsatz öffnen
          </Button>

          {call.phase === "idle" ? (
            <Button
              variant="outline"
              size="lg"
              className="h-9 rounded-[10px] px-2.5"
              onClick={() => setCall({ phase: "dialing" })}
            >
              Melder zurückrufen
            </Button>
          ) : (
            <div className="flex items-center gap-3">
              <span className="text-sm leading-5 tabular-nums">
                {call.phase === "dialing" ? (
                  <span className="text-muted-foreground">Rufe {alarm.callback.phone} an …</span>
                ) : (
                  <>
                    <span className="mr-2 inline-block size-1.5 rounded-full bg-status-2 align-middle" />
                    {alarm.callback.name}<span className="ml-2 text-muted-foreground">{fmtDuration(elapsed)}</span>
                  </>
                )}
              </span>
              <Button variant="outline" size="sm" onClick={hangUp}>
                {call.phase === "dialing" ? "Abbrechen" : "Auflegen"}
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

function fmtDuration(s: number) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
}
