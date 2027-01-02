import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { cn } from "@/lib/utils"

type Props = {
  children: ReactNode
  /** Der Rahmen gibt die verfügbare Höhe vor (z. B. absolute + top/bottom oder h-full) */
  className?: string
  innerClassName?: string
  origin?: "top left" | "top right"
  /** Kleinste erlaubte Skalierung; darunter wird gescrollt, damit Abstände und Schrift nicht zu klein werden:
   * der Bereich mit data-fit-scroll (Inhalt: data-fit-content), sonst der ganze Rahmen */
  min?: number
  /** Einmal verkleinert, bei gleicher Fensterhöhe nicht wieder vergrößern (kein Springen beim Tab-Wechsel) */
  sticky?: boolean
}

/** Passt den Inhalt in die verfügbare Höhe ein, damit auf dem PC nichts gescrollt werden muss. */
export function FitHeight({ children, className, innerClassName, origin = "top left", min = 0.7, sticky }: Props) {
  const outer = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const last = useRef({ avail: 0, k: 1, scroll: false })
  const [fit, setFit] = useState({ avail: 0, k: 1, scroll: false })

  const measure = useCallback(() => {
    const o = outer.current
    const i = inner.current
    if (!o || !i || !o.clientHeight) return
    const avail = o.clientHeight
    const scroller = i.querySelector<HTMLElement>("[data-fit-scroll]")
    // Aktiver Inhalt des Scrollbereichs. Fehlt er (z. B. Verlauf, beliebig lang), bleibt die Größe, wie sie ist.
    const content = scroller?.querySelector<HTMLElement>("[data-fit-content]")
    if (scroller && !content) {
      if (last.current.avail !== avail) setFit((last.current = { ...last.current, avail }))
      return
    }
    const natural = i.scrollHeight + (scroller && content ? content.offsetHeight - scroller.clientHeight : 0)
    const scroll = !scroller && natural * min > avail + 1
    let k = Math.min(1, Math.max(min, avail / natural))
    if (sticky && last.current.avail === avail) k = Math.min(k, last.current.k)
    if (last.current.avail === avail && last.current.scroll === scroll && Math.abs(last.current.k - k) < 0.004) return
    last.current = { avail, k, scroll }
    setFit(last.current)
  }, [min, sticky])

  // nach jedem Rendern prüfen: Inhalt kann sich geändert haben (Tab, neue Meldung)
  useLayoutEffect(measure)
  useEffect(() => {
    const ro = new ResizeObserver(measure)
    ro.observe(outer.current!)
    ro.observe(inner.current!)
    document.fonts?.ready.then(measure)
    return () => ro.disconnect()
  }, [measure])

  return (
    <div ref={outer} className={cn("pointer-events-none", fit.scroll && "overflow-y-auto [scrollbar-width:thin]", className)}>
      <div
        ref={inner}
        className={cn("flex flex-col *:pointer-events-auto", innerClassName)}
        style={{
          transform: fit.k < 1 ? `scale(${fit.k})` : undefined,
          transformOrigin: origin,
          maxHeight: fit.avail && !fit.scroll ? fit.avail / fit.k : undefined,
        }}
      >
        {children}
      </div>
    </div>
  )
}
