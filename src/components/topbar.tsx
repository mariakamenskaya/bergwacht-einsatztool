import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ThemeToggle } from "@/components/theme-toggle"
import logo from "@/assets/figma/logo.png"
import avatar from "@/assets/figma/avatar.png"

export const NAV = [
  { id: "uebersicht", label: "Übersicht" },
  { id: "alarmierungen", label: "Alarmierungen" },
  { id: "karte", label: "Karte" },
  { id: "kraefte", label: "Kräfte & Trupps" },
  { id: "einsatzmittel", label: "Einsatzmittel" },
] as const

type Props = { value: string; onChange: (v: string) => void }

export function Topbar({ value, onChange }: Props) {
  return (
    <header className="sticky top-0 z-20 grid h-14 grid-cols-[1fr_auto_1fr] items-center gap-4 border-b border-border/60 bg-background px-4">
      <div className="flex items-center gap-4">
        <img src={logo} alt="" className="h-8 w-auto" />
        <span className="text-sm leading-5 font-semibold tracking-[0.84px]">BERGWACHT RAMSAU</span>
      </div>

      <Tabs value={value} onValueChange={(v) => onChange(String(v))}>
        <TabsList variant="line" className="gap-5">
          {NAV.map((n) => (
            <TabsTrigger key={n.id} value={n.id} className="px-2.5 uppercase">
              {n.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="flex items-center justify-end gap-2">
        <ThemeToggle />
        <Avatar className="size-8">
          <AvatarImage src={avatar} alt="Einsatzleiter" />
          <AvatarFallback>EL</AvatarFallback>
        </Avatar>
      </div>
    </header>
  )
}
