import { useEffect, useState } from "react"
import { Copy, Phone } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

/** Telefonnummer als Text-Button, überall gleich: Klick öffnet „Anrufen“ und „Nummer kopieren“ (Anruf simuliert) */
export function PhoneButton({ name, phone, onCall, className }: { name: string; phone: string; onCall: (name: string) => void; className?: string }) {
  const [note, setNote] = useState<string | null>(null)
  useEffect(() => {
    if (!note) return
    const t = setTimeout(() => setNote(null), 2200)
    return () => clearTimeout(t)
  }, [note])
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="link"
            className={cn("h-6 justify-start p-0 text-sm font-medium tabular-nums underline decoration-foreground/35 underline-offset-4 hover:decoration-foreground aria-expanded:decoration-foreground", className)}
            aria-label={`${phone}, ${name} anrufen oder Nummer kopieren`}
          />
        }
      >
        <span aria-live="polite">{note ?? phone}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-48">
        <DropdownMenuItem
          onClick={() => {
            setNote("Rufe an …")
            onCall(name)
          }}
        >
          <Phone strokeWidth={1.5} />
          Anrufen
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() =>
            navigator.clipboard.writeText(phone).then(
              () => setNote("Nummer kopiert"),
              () => setNote("Kopieren nicht möglich"),
            )
          }
        >
          <Copy strokeWidth={1.5} />
          Nummer kopieren
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Macht Telefonnummern innerhalb eines Textes zu Text-Buttons, z. B. „Koch, Martin (34), +49 178 1234567“ */
export function TextWithPhone({ text, name, onCall }: { text: string; name?: string; onCall: (name: string) => void }) {
  const m = text.match(/^(.*?)(\+49[\d ]+)$/)
  if (!m) return text
  return (
    <>
      {m[1]}
      <PhoneButton name={m[1].replace(/, $/, "") || name || "Kontakt"} phone={m[2]} onCall={onCall} className="h-5" />
    </>
  )
}
