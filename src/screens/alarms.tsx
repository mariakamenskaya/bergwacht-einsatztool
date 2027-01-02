import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { DashboardCard } from "@/components/dashboard-card"
import { TextWithPhone } from "@/components/phone-button"
import { ALARM_EVENT, HISTORY, MISSION, MISSION_FACTS } from "@/data/mission"
import type { DayEvent } from "@/data/mock"

const NAME = `Einsatz ${MISSION.title} ${MISSION.number}`

/** Liste unter „Alarmierungen“: eine Ebene über dem Protokoll */
export function AlarmList({ onOpen }: { onOpen: () => void }) {
  return (
    <Page>
      <h1 className="text-lg leading-7 font-semibold">Alarmierungen</h1>
      <DashboardCard title="Aktive Einsätze">
        <Table>
          <TableHeader className="bg-muted">
            <TableRow className="hover:bg-transparent">
              {["Einsatz", "Nummer", "Alarmiert", "Status"].map((h) => (
                <TableHead key={h} className="h-9 text-xs font-semibold">{h}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow className="cursor-pointer" onClick={onOpen}>
              <TableCell>
                <button type="button" className="rounded-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">
                  {MISSION.title}
                </button>
              </TableCell>
              <TableCell className="tabular-nums">{MISSION.number}</TableCell>
              <TableCell className="tabular-nums">{ALARM_EVENT.time}</TableCell>
              <TableCell><Badge variant="destructive">Aktiver Einsatz</Badge></TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </DashboardCard>
    </Page>
  )
}

/** Einsatzdetails: Alarmmeldung und lückenloses Protokoll mit allen Rückmeldungen, Neuestes oben */
export function MissionProtocol({ events, onBack, onCall }: { events: DayEvent[]; onBack: () => void; onCall: (name: string) => void }) {
  const entries = [
    ...events.filter((e) => e.time >= ALARM_EVENT.time).map((e) => (e.text === ALARM_EVENT.text ? { ...ALARM_EVENT, source: "ILS" } : e)),
    ...HISTORY,
  ]
  return (
    <Page>
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem><BreadcrumbLink onClick={onBack}>Alarmierungen</BreadcrumbLink></BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem><BreadcrumbPage>{NAME}</BreadcrumbPage></BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-lg leading-7 font-semibold">{NAME}</h1>
        <Badge variant="destructive">Aktiver Einsatz</Badge>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[380px_1fr]">
        <DashboardCard title="Alarmmeldung" meta={ALARM_EVENT.time} contentClassName="flex flex-col gap-5">
          <p className="rounded-lg bg-muted px-3 py-2.5 text-sm leading-5">„{ALARM_EVENT.detail!.message}“</p>
          <dl className="flex flex-col gap-4 text-sm leading-5">
            {MISSION_FACTS.map((f) => (
              <div key={f.label} className="flex flex-col gap-0.5">
                <dt className="text-xs leading-4 text-muted-foreground">{f.label}</dt>
                <dd className={f.muted ? "text-muted-foreground" : undefined}>
                  {[f.value].flat().map((l) => (
                    <p key={l}><TextWithPhone text={l} name={MISSION.reporter.name} onCall={onCall} /></p>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </DashboardCard>

        <DashboardCard title="Protokoll" meta={`${entries.length} Einträge`}>
          <Table className="table-fixed">
            <colgroup>
              <col className="w-[72px]" />
              <col className="w-[210px]" />
              <col />
            </colgroup>
            <TableHeader className="bg-muted">
              <TableRow className="hover:bg-transparent">
                {["Zeit", "Von", "Eintrag"].map((h) => (
                  <TableHead key={h} className="h-9 text-xs font-semibold">{h}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map((e, i) => (
                <TableRow key={entries.length - i} className="align-top hover:bg-transparent *:py-2.5 *:align-top *:whitespace-normal">
                  <TableCell className="text-muted-foreground tabular-nums">{e.time}</TableCell>
                  <TableCell>{e.source ?? e.detail?.source ?? "Einsatzleitung"}</TableCell>
                  <TableCell>
                    <p>{e.text}</p>
                    {e.detail && !e.detail.summary && <p className="mt-1 text-muted-foreground">{e.detail.message}</p>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DashboardCard>
      </div>
    </Page>
  )
}

function Page({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-[calc(100dvh-56px)] lg:h-[calc(100dvh-56px)] lg:overflow-y-auto">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-5 p-6 max-sm:p-4">{children}</div>
    </main>
  )
}
