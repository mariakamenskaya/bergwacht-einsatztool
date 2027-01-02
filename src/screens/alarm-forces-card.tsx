import { useState } from "react"
import { Check, Plus, X } from "lucide-react"
import { Eyebrow } from "@/components/dashboard-card"
import { ReplyCount, RescuerRow } from "@/components/rescuer-row"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { MEMBERS, SMS_BLOCKS, SMS_REPLIES, type AlarmStatus } from "@/data/mission"

type Props = {
  alarmed: Record<string, AlarmStatus>
  /** SMS ist verschickt: statt des Textfelds stehen hier die Rückmeldungen */
  sent: boolean
  onSend: (text: string) => void
  onOpenProtocol: () => void
  onClose: () => void
}

/** Card/Einsatzkräfte alarmieren (Figma), rechts neben dem Einsatzfenster: erst die SMS, danach die Rückmeldungen */
export function AlarmForcesCard({ alarmed, sent, onSend, onOpenProtocol, onClose }: Props) {
  return (
    <section
      className={`flex max-w-full shrink-0 flex-col gap-5 rounded-[10px] border border-border bg-card/95 p-5 text-card-foreground shadow-xl backdrop-blur ${sent ? "w-[407px] short:w-[720px]" : "w-[407px]"}`}
    >
      <header className="flex items-center justify-between">
        <h3 className="text-sm leading-5 font-semibold">{sent ? "Rückmeldungen" : "Nachalarmierung per SMS"}</h3>
        <Button variant="ghost" size="icon-sm" className="ml-3.5 rounded-md" aria-label="Schließen" onClick={onClose}>
          <X className="size-4" strokeWidth={1.5} />
        </Button>
      </header>
      {sent ? <Replies alarmed={alarmed} onOpenProtocol={onOpenProtocol} /> : <Compose onSend={onSend} />}
    </section>
  )
}

/** Länge einer SMS, ab der zweiten zusammengehörigen passen je 153 Zeichen hinein */
const smsCount = (n: number) => (n <= 160 ? 1 : Math.ceil(n / 153))

function Compose({ onSend }: { onSend: (text: string) => void }) {
  const [text, setText] = useState("")
  /** Textbaustein anfügen; steht er schon im Text, wieder herausnehmen */
  const toggle = (block: string) =>
    setText((t) => (t.includes(block) ? t.replace(block, "") : `${t} ${block}`).replace(/ {2,}/g, " ").trim())
  const n = text.trim().length
  return (
    <>
      <div className="flex flex-col gap-2">
        <Eyebrow>Empfänger</Eyebrow>
        <p className="text-sm leading-5">Weitere Bergwachtmitglieder ({MEMBERS.length})</p>
      </div>
      <div className="flex flex-col gap-2">
        <Eyebrow>Textbausteine</Eyebrow>
        <div className="flex flex-wrap gap-2">
          {SMS_BLOCKS.map((b) => {
            const on = text.includes(b.text)
            return (
              <Button key={b.label} size="xs" variant={on ? "secondary" : "outline"} className="h-7 rounded-md border-border px-2.5 text-xs" aria-pressed={on} onClick={() => toggle(b.text)}>
                {on ? <Check strokeWidth={1.5} /> : <Plus strokeWidth={1.5} />}
                {b.label}
              </Button>
            )
          })}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="sms-text" className="font-normal"><Eyebrow>Nachricht</Eyebrow></Label>
        <Textarea id="sms-text" value={text} onChange={(e) => setText(e.target.value)} className="min-h-28" placeholder="Nachricht schreiben" />
        <p className="text-xs leading-4 text-muted-foreground tabular-nums">
          {n} Zeichen{n > 0 && `, ${smsCount(n)} SMS pro Person`}
        </p>
      </div>
      <Button className="h-10 rounded-[10px] font-semibold" disabled={n === 0} onClick={() => onSend(text.trim())}>
        SMS an {MEMBERS.length} Mitglieder senden
      </Button>
    </>
  )
}

function Replies({ alarmed, onOpenProtocol }: { alarmed: Record<string, AlarmStatus>; onOpenProtocol: () => void }) {
  return (
    <>
      <div className="flex flex-col gap-3">
        <p className="text-xs leading-4 font-medium">
          Nachalarmiert ({MEMBERS.length})
          <ReplyCount status={MEMBERS.map((m) => alarmed[m.name] ?? "alarmiert")} />
        </p>
        {/* Niedrige Fenster: zwei Spalten, damit alle ohne Scrollen sichtbar sind */}
        <div className="grid gap-x-8 gap-y-2 short:grid-flow-col short:grid-rows-[repeat(10,auto)]">
          {MEMBERS.map((r) => {
            const status = alarmed[r.name] ?? "alarmiert"
            return <RescuerRow key={r.name} rescuer={r} status={status} reply={status === "komme" ? SMS_REPLIES[r.name]?.reply : undefined} />
          })}
        </div>
      </div>
      <Button variant="outline" size="sm" className="h-7 self-start rounded-md px-2.5 text-xs" onClick={onOpenProtocol}>
        Im Protokoll ansehen
      </Button>
    </>
  )
}
