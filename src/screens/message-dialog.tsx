import { useRef } from "react"
import { X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { MISSION_FACTS } from "@/data/mission"
import type { DayEvent } from "@/data/mock"
import { cn } from "@/lib/utils"

/**
 * Einsatz mit ausgeklappter Meldung, gleicher Aufbau wie die Alarmierung auf dem Dashboard.
 * Schließt über X, Esc oder Klick auf die dunkle Fläche.
 */
export function MessageDialog({ event, onClose }: { event: DayEvent | null; onClose: () => void }) {
  // Inhalt während der Schließ-Animation stehen lassen
  const last = useRef(event)
  if (event) last.current = event
  const e = last.current
  const facts = [...(e?.detail?.facts ?? []), ...MISSION_FACTS]

  return (
    <Dialog open={event !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        showCloseButton={false}
        overlayClassName="bg-[#0a0a0acc] supports-backdrop-filter:backdrop-blur-[2px]"
        className="light max-h-[calc(100dvh-2rem)] w-[700px] gap-6 overflow-y-auto rounded-[10px] bg-card px-6 py-4 text-foreground shadow-2xl ring-1 ring-border sm:max-w-[min(700px,calc(100%-2rem))]"
      >
        {e && (
          <>
            <div className="flex items-center gap-3 rounded-[10px] bg-alarm py-2 pr-2 pl-4 text-white">
              <DialogTitle className="text-sm leading-5 font-semibold">{e.detail?.title ?? "Meldung"}</DialogTitle>
              <span className="ml-auto text-xs leading-4 tabular-nums">
                {[e.detail ? e.detail.source : "Einsatztagebuch", e.time].filter(Boolean).join(" · ")}
              </span>
              <DialogClose
                render={
                  <Button variant="ghost" size="icon-sm" className="rounded-md text-white hover:bg-white/15 hover:text-white" aria-label="Schließen" />
                }
              >
                <X className="size-4" strokeWidth={1.5} />
              </DialogClose>
            </div>

            <DialogDescription render={<blockquote />} className="rounded-lg bg-muted px-3 py-2.5 text-sm leading-5 text-foreground">
              {e.detail ? `„${e.detail.message}“` : e.text}
            </DialogDescription>

            <dl className="grid grid-cols-[130px_1fr] gap-x-3 gap-y-3 pb-2 text-sm leading-5 max-sm:grid-cols-[100px_1fr]">
              {facts.map((f) => (
                <div key={f.label} className="contents">
                  <dt className="text-muted-foreground">{f.label}</dt>
                  <dd className={cn("font-medium", f.muted && "text-muted-foreground")}>
                    {Array.isArray(f.value) ? f.value.map((l) => <p key={l}>{l}</p>) : f.value}
                  </dd>
                </div>
              ))}
            </dl>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
