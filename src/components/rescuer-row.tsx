import { QualBadge } from "@/components/qual-badge"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { replyText, type AlarmStatus, type Rescuer } from "@/data/mission"
import { cn } from "@/lib/utils"

const STATUS_DOT: Record<AlarmStatus, string> = { alarmiert: "bg-amber-400", komme: "bg-status-2", abgesagt: "bg-status-6" }

/** Stand der Rückmeldungen, steht rechts neben der Überschrift einer Gruppe */
export function ReplyCount({ status }: { status: AlarmStatus[] }) {
  const n = (s: AlarmStatus) => status.filter((x) => x === s).length
  return (
    <span className="ml-2 font-normal text-muted-foreground tabular-nums" aria-live="polite">
      {n("komme")} kommen, {n("abgesagt")} abgesagt, {n("alarmiert")} offen
    </span>
  )
}

/** Zeile einer Einsatzkraft: Ampelpunkt und Name mit Rückmeldung im Tooltip, danach die Qualifikationen */
export function RescuerRow({ rescuer, status, reply }: { rescuer: Rescuer; status: AlarmStatus; reply?: string }) {
  return (
    <div className="flex h-[22px] items-center gap-6">
      <span className="flex w-[172px] shrink-0">
        <Tooltip>
          <TooltipTrigger render={<span className="flex min-w-0 cursor-default items-center gap-2" />}>
            <span className={cn("size-2 shrink-0 rounded-full transition-colors duration-300", STATUS_DOT[status])} />
            <span className="truncate text-sm leading-5">{rescuer.name}</span>
          </TooltipTrigger>
          <TooltipContent>{replyText(status, reply)}</TooltipContent>
        </Tooltip>
      </span>
      <span className="flex gap-1">
        {rescuer.quals.map((q) => (
          <QualBadge key={q} q={q} />
        ))}
      </span>
    </div>
  )
}
