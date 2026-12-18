import { Check, UserPlus, X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { RESCUERS } from "@/data/mission"
import type { AlarmStatus } from "@/screens/mission-panel"

const QUAL: Record<string, string> = {
  EL: "Einsatzleiter",
  LR: "Luftretter",
  BR: "Bergretter",
  ST: "Sanitäter",
  NA: "Notarzt",
  DP: "Drohnenpilot",
}

/** Card/Einsatzkräfte alarmieren (Figma) – öffnet rechts neben dem Einsatzfenster */
export function AlarmForcesCard({
  alarmed,
  onAlarm,
  onClose,
}: {
  alarmed: Record<string, AlarmStatus>
  onAlarm: (name: string) => void
  onClose: () => void
}) {
  const available = RESCUERS.filter((r) => !alarmed[r.name]).length

  return (
    <section className="flex w-[407px] flex-col gap-5 rounded-[10px] border border-border bg-card/95 px-4 py-5 text-card-foreground shadow-xl backdrop-blur">
      <header className="flex items-center justify-between">
        <h3 className="text-sm leading-5 font-semibold">Einsatzkräfte alarmieren</h3>
        <span className="ml-5 flex-1 text-right text-xs leading-4 text-muted-foreground">aktualisiert vor 1 min</span>
        <Button variant="ghost" size="icon-sm" className="ml-3.5 rounded-md" aria-label="Schließen" onClick={onClose}>
          <X className="size-4" strokeWidth={1.5} />
        </Button>
      </header>

      <div className="flex flex-col gap-2">
        <p className="text-xs leading-4 font-medium">Verfügbar ({available})</p>
        {RESCUERS.map((r) => {
          const state = alarmed[r.name]
          return (
            <div key={r.name} className="flex h-7 items-center gap-4">
              <span className="w-[150px] text-sm leading-5">{r.name}</span>
              <span className="flex w-[155px] gap-2">
                {r.quals.map((q) => (
                  <Tooltip key={q}>
                    <TooltipTrigger render={<Badge variant="secondary" className="h-[22px] px-2 text-xs" />}>{q}</TooltipTrigger>
                    <TooltipContent>{QUAL[q]}</TooltipContent>
                  </Tooltip>
                ))}
              </span>
              {!r.me &&
                (state ? (
                  <span
                    className="ml-auto grid size-7 place-items-center rounded-md bg-secondary text-muted-foreground"
                    title={state === "komme" ? "Kommt" : "Alarmiert, wartet auf Rückmeldung"}
                  >
                    <Check className="size-4" strokeWidth={1.5} />
                  </span>
                ) : (
                  <Button
                    variant="outline"
                    size="icon-sm"
                    className="ml-auto rounded-md"
                    aria-label={`${r.name} alarmieren`}
                    onClick={() => onAlarm(r.name)}
                  >
                    <UserPlus className="size-4" strokeWidth={1.5} />
                  </Button>
                ))}
            </div>
          )
        })}
      </div>
    </section>
  )
}
