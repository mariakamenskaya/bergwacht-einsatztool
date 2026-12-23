import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ChevronDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { ThemeToggle } from "@/components/theme-toggle"
import logo from "@/assets/figma/logo.png"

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
        <span className="text-sm leading-5 font-semibold tracking-[0.84px] whitespace-nowrap max-xl:hidden">BERGWACHT RAMSAU</span>
      </div>

      <Tabs value={value} onValueChange={(v) => onChange(String(v))} className="max-lg:hidden">
        <TabsList variant="line" className="gap-5">
          {NAV.map((n) => (
            <TabsTrigger key={n.id} value={n.id} className="px-2.5 uppercase">
              {n.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {/* Schmale Fenster: Navigation als Menü */}
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" className="gap-1.5 uppercase lg:hidden" />}>
          {NAV.find((n) => n.id === value)?.label}
          <ChevronDown className="size-4" strokeWidth={1.5} />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="center" className="w-48">
          {NAV.map((n) => (
            <DropdownMenuItem key={n.id} onClick={() => onChange(n.id)}>
              {n.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <div className="flex items-center justify-end gap-2">
        <ThemeToggle />
        {/* Neutraler Avatar: Initialen des angemeldeten Einsatzleiters (Andreas Punz) */}
        <Tooltip>
          <TooltipTrigger render={<Avatar className="size-8" />}>
            <AvatarFallback className="text-xs font-medium">AP</AvatarFallback>
          </TooltipTrigger>
          <TooltipContent>Andreas Punz · Einsatzleiter</TooltipContent>
        </Tooltip>
      </div>
    </header>
  )
}
