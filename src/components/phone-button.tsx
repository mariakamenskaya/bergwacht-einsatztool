import { useEffect, useState } from "react"
import { Phone } from "lucide-react"
import { Button } from "@/components/ui/button"

/** Telefonnummer als Button, simuliert den Anruf kurz (Prototyp) */
export function PhoneButton({ name, phone, onCall }: { name: string; phone: string; onCall: (name: string) => void }) {
  const [calling, setCalling] = useState(false)
  useEffect(() => {
    if (!calling) return
    const t = setTimeout(() => setCalling(false), 2200)
    return () => clearTimeout(t)
  }, [calling])
  return (
    <Button
      variant="outline"
      size="xs"
      className="h-6 min-w-[133px] gap-1.5 rounded-md bg-background px-2 text-xs tabular-nums"
      aria-label={`${name} anrufen, ${phone}`}
      onClick={() => {
        if (calling) return
        setCalling(true)
        onCall(name)
      }}
    >
      {calling ? "Rufe an …" : phone}
      <Phone className="size-3" strokeWidth={1.5} />
    </Button>
  )
}
