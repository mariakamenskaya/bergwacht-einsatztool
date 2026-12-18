import type { ReactNode } from "react"
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { cn } from "@/lib/utils"

type Props = {
  title: string
  meta?: ReactNode
  children: ReactNode
  className?: string
  contentClassName?: string
}

/** Panel-Karte des Dashboards: Titel links, Zeitstempel rechts. */
export function DashboardCard({ title, meta, children, className, contentClassName }: Props) {
  return (
    <Card
      className={cn(
        "gap-5 rounded-[10px] py-5 ring-0 border border-border shadow-none [--card-spacing:--spacing(5)]",
        className,
      )}
    >
      <CardHeader className="flex items-center gap-2">
        <CardTitle className="text-sm font-semibold leading-5">{title}</CardTitle>
        {meta && (
          <CardAction className="ml-auto self-center text-xs leading-4 text-muted-foreground tabular-nums">
            {meta}
          </CardAction>
        )}
      </CardHeader>
      <CardContent className={contentClassName}>{children}</CardContent>
    </Card>
  )
}

/** Kleine Abschnittsbeschriftung, z. B. „QUALIFIKATIONEN“. */
export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="text-[10px] leading-4 tracking-[0.4px] uppercase text-muted-foreground">{children}</p>
  )
}
