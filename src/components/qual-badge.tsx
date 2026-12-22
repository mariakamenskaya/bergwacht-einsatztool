import { Badge } from "@/components/ui/badge"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

const QUAL: Record<string, string> = {
  EL: "Einsatzleiter",
  LR: "Luftretter",
  BR: "Bodenretter",
  ST: "Sanitäter",
  BA: "Bergarzt",
  DP: "Drohnenpilot",
}

/** Kürzel der Qualifikation, ausgeschrieben im Tooltip */
export function QualBadge({ q }: { q: string }) {
  return (
    <Tooltip>
      <TooltipTrigger render={<Badge variant="secondary" className="h-[22px] cursor-default px-2 text-xs" />}>{q}</TooltipTrigger>
      <TooltipContent>{QUAL[q]}</TooltipContent>
    </Tooltip>
  )
}
