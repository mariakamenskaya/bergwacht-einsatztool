import { Check, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { QualBadge } from "@/components/qual-badge"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { MEMBERS, replyText, type AlarmStatus } from "@/data/mission"

/** Card/Einsatzkräfte alarmieren (Figma) – öffnet rechts neben dem Einsatzfenster */
export function AlarmForcesCard({ alarmed, onClose }: { alarmed: Record<string, AlarmStatus>; onClose: () => void }) {
  const coming = MEMBERS.filter((r) => alarmed[r.name] === "komme").length

  return (
    <section className="flex w-[407px] max-w-full shrink-0 flex-col gap-5 rounded-[10px] border border-border bg-card/95 px-4 py-5 text-card-foreground shadow-xl backdrop-blur short:w-[720px] short:gap-3 short:py-3">
      <header className="flex items-center justify-between">
        <h3 className="text-sm leading-5 font-semibold">Einsatzkräfte alarmieren</h3>
        <span className="ml-5 flex-1 text-right text-xs leading-4 text-muted-foreground">aktualisiert vor 1 min</span>
        <Button variant="ghost" size="icon-sm" className="ml-3.5 rounded-md" aria-label="Schließen" onClick={onClose}>
          <X className="size-4" strokeWidth={1.5} />
        </Button>
      </header>

      <div className="flex flex-col gap-2">
        <p className="text-xs leading-4 font-medium" aria-live="polite">
          Nachalarmiert ({MEMBERS.length}) · {coming} kommen
        </p>
        {/* Niedrige Fenster: zwei Spalten, damit alle ohne Scrollen sichtbar sind */}
        <div className="grid gap-x-8 gap-y-0.5 short:grid-flow-col short:grid-rows-[repeat(11,auto)]">
          {MEMBERS.map((r) => (
            <div key={r.name} className="flex h-7 items-center gap-4">
              <span className="w-[150px] truncate text-sm leading-5">{r.name}</span>
              <span className="flex gap-1">
                {r.quals.map((q) => (
                  <QualBadge key={q} q={q} />
                ))}
              </span>
              {alarmed[r.name] === "komme" ? (
                <Tooltip>
                  <TooltipTrigger render={<span className="ml-auto grid size-6 place-items-center rounded-md bg-secondary text-foreground" />}>
                    <Check className="size-4" strokeWidth={1.5} />
                  </TooltipTrigger>
                  <TooltipContent>{replyText("komme")}</TooltipContent>
                </Tooltip>
              ) : (
                <Tooltip>
                  <TooltipTrigger render={<span className="ml-auto grid size-6 place-items-center" />}>
                    <span className="size-2 animate-pulse rounded-full bg-amber-400" />
                  </TooltipTrigger>
                  <TooltipContent>{replyText("alarmiert")}</TooltipContent>
                </Tooltip>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
