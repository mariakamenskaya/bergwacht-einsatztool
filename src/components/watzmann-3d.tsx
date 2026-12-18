import { useEffect, useRef, useState } from "react"
import * as THREE from "three"
import { OrbitControls } from "three/addons/controls/OrbitControls.js"
import { cn } from "@/lib/utils"

/* ------------------------------------------------------------------ Daten */

type Meta = {
  center: { lat: number; lon: number }
  sizeMeters: number
  grid: number
  minElevation: number
  maxElevation: number
}

type Place = { name: string; elevation: number; lat: number; lon: number; peak?: boolean }

const PLACES: Place[] = [
  { name: "Mittelspitze", elevation: 2713, lat: 47.5542, lon: 12.9225, peak: true },
  { name: "Hocheck", elevation: 2651, lat: 47.5611, lon: 12.9239, peak: true },
  { name: "Südspitze", elevation: 2712, lat: 47.5469, lon: 12.9167, peak: true },
  { name: "Kleiner Watzmann", elevation: 2307, lat: 47.5606, lon: 12.9536, peak: true },
  { name: "Watzmannhaus", elevation: 1930, lat: 47.5719, lon: 12.9272 },
  { name: "Kührointalm", elevation: 1420, lat: 47.5761, lon: 12.9556 },
  { name: "Wimbachgrieshütte", elevation: 1327, lat: 47.5508, lon: 12.8936 },
  { name: "St. Bartholomä", elevation: 604, lat: 47.5469, lon: 12.9686 },
]

const EXAGGERATION = 1.15 // leichte Überhöhung, damit das Relief im Hintergrund lesbar bleibt
const KM = 1 / 1000

const R = 6378137
const merc = (lat: number, lon: number) => [
  (lon * Math.PI * R) / 180,
  R * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)),
]

/* --------------------------------------------------------------- Szenerie */

const THEMES = {
  dark: {
    exposure: 0.85,
    hemiSky: 0x9fb4d6,
    hemiGround: 0x1a1d24,
    hemi: 0.55,
    sun: 0xc9d6ff,
    sunI: 1.6,
    side: 0x1c1c1c,
    fog: 0x0a0a0a,
  },
  light: {
    exposure: 1.05,
    hemiSky: 0xffffff,
    hemiGround: 0x8a8f99,
    hemi: 0.9,
    sun: 0xfff4e0,
    sunI: 2.4,
    side: 0xd4d4d4,
    fog: 0xe9ebee,
  },
} as const

const labelInk = {
  dark: {
    name: "text-white [text-shadow:0_1px_3px_rgb(0_0_0/0.8)]",
    sub: "text-white/70 [text-shadow:0_1px_3px_rgb(0_0_0/0.8)]",
    tick: "bg-white/70",
  },
  light: {
    name: "text-neutral-900 [text-shadow:0_0_3px_rgb(255_255_255/0.95),0_0_6px_rgb(255_255_255/0.8)]",
    sub: "text-neutral-700 [text-shadow:0_0_3px_rgb(255_255_255/0.95)]",
    tick: "bg-neutral-900/60",
  },
} as const

type Props = { theme: "dark" | "light"; className?: string }

export function Watzmann3D({ theme, className }: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const labelsRef = useRef<HTMLDivElement>(null)
  const themeRef = useRef(theme)
  const applyThemeRef = useRef<(t: "dark" | "light") => void>(() => {})
  const [ready, setReady] = useState(false)
  const [error, setError] = useState(false)

  useEffect(() => {
    themeRef.current = theme
    applyThemeRef.current(theme)
  }, [theme])

  useEffect(() => {
    const host = hostRef.current!
    const labelHost = labelsRef.current!
    let disposed = false
    let raf = 0
    const cleanups: (() => void)[] = []

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    host.appendChild(renderer.domElement)
    renderer.domElement.style.display = "block"

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 200)

    const hemi = new THREE.HemisphereLight()
    const sun = new THREE.DirectionalLight()
    // flaches Licht aus Westen/Südwesten → Grate werfen lange Schatten-Kanten
    sun.position.set(-8, 6, 4)
    scene.add(hemi, sun)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.06
    controls.enablePan = false
    controls.autoRotate = true
    controls.autoRotateSpeed = 0.35
    controls.minDistance = 8
    controls.maxDistance = 30
    controls.minPolarAngle = 0.35
    controls.maxPolarAngle = 1.25
    controls.zoomToCursor = false

    let sideMat: THREE.MeshStandardMaterial | null = null

    const applyTheme = (t: "dark" | "light") => {
      const c = THEMES[t]
      renderer.toneMappingExposure = c.exposure
      hemi.color.set(c.hemiSky)
      hemi.groundColor.set(c.hemiGround)
      hemi.intensity = c.hemi
      sun.color.set(c.sun)
      sun.intensity = c.sunI
      sideMat?.color.set(c.side)
      scene.fog = new THREE.Fog(c.fog, 22, 48)
    }
    applyThemeRef.current = applyTheme
    applyTheme(themeRef.current)

    // Nach einer Benutzer-Interaktion kurz warten, dann wieder automatisch drehen
    let idleTimer = 0
    const onStart = () => {
      controls.autoRotate = false
      window.clearTimeout(idleTimer)
    }
    const onEnd = () => {
      idleTimer = window.setTimeout(() => (controls.autoRotate = true), 4000)
    }
    controls.addEventListener("start", onStart)
    controls.addEventListener("end", onEnd)

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = host
      renderer.setSize(w, h, false)
      renderer.domElement.style.width = `${w}px`
      renderer.domElement.style.height = `${h}px`
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    const ro = new ResizeObserver(resize)
    ro.observe(host)
    resize()

    async function build() {
      const [meta, buf, tex] = await Promise.all([
        fetch(`${import.meta.env.BASE_URL}terrain/meta.json`).then((r) => r.json() as Promise<Meta>),
        fetch(`${import.meta.env.BASE_URL}terrain/heights.bin`).then((r) => r.arrayBuffer()),
        new THREE.TextureLoader().loadAsync(`${import.meta.env.BASE_URL}terrain/dop.jpg`),
      ])
      if (disposed) return

      const N = meta.grid
      const heights = new Uint16Array(buf)
      const size = meta.sizeMeters * KM
      const base = meta.minElevation - 250
      const yOf = (dm: number) => ((dm / 10 - base) * KM) * EXAGGERATION

      // Oberfläche
      const geo = new THREE.PlaneGeometry(size, size, N - 1, N - 1)
      geo.rotateX(-Math.PI / 2)
      const pos = geo.attributes.position as THREE.BufferAttribute
      for (let i = 0; i < pos.count; i++) pos.setY(i, yOf(heights[i]))
      geo.computeVertexNormals()

      tex.colorSpace = THREE.SRGBColorSpace
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy()
      const surface = new THREE.Mesh(
        geo,
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, metalness: 0 }),
      )

      // Seitenwände + Boden: macht aus der Fläche einen „Geländeblock“
      const half = size / 2
      const edge = (k: number, side: 0 | 1 | 2 | 3) => {
        // liefert [x, z, Höhe] am Rand, k = 0..N-1
        const map = [
          [k, 0], // Nord
          [N - 1, k], // Ost
          [N - 1 - k, N - 1], // Süd
          [0, N - 1 - k], // West
        ][side]
        const [i, j] = map
        const x = -half + (size * i) / (N - 1)
        const z = -half + (size * j) / (N - 1)
        return [x, z, yOf(heights[j * N + i])] as const
      }
      const wall: number[] = []
      for (let s = 0; s < 4; s++) {
        for (let k = 0; k < N - 1; k++) {
          const [x1, z1, y1] = edge(k, s as 0)
          const [x2, z2, y2] = edge(k + 1, s as 0)
          wall.push(x1, y1, z1, x1, 0, z1, x2, y2, z2, x2, y2, z2, x1, 0, z1, x2, 0, z2)
        }
      }
      wall.push(-half, 0, -half, half, 0, half, half, 0, -half, -half, 0, -half, -half, 0, half, half, 0, half)
      const wallGeo = new THREE.BufferGeometry()
      wallGeo.setAttribute("position", new THREE.Float32BufferAttribute(wall, 3))
      wallGeo.computeVertexNormals()
      sideMat = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide })
      const walls = new THREE.Mesh(wallGeo, sideMat)

      const model = new THREE.Group()
      model.add(surface, walls)
      model.position.y = -1.0
      scene.add(model)
      applyTheme(themeRef.current)

      // Orte → lokale Koordinaten (km), auf Rasterhöhe gesetzt
      const [cx, cy] = merc(meta.center.lat, meta.center.lon)
      const scale = Math.cos((meta.center.lat * Math.PI) / 180)
      const toGrid = (x: number, z: number) => [
        Math.round(((x + half) / size) * (N - 1)),
        Math.round(((z + half) / size) * (N - 1)),
      ]
      const anchors = PLACES.map((p) => {
        const [mx, my] = merc(p.lat, p.lon)
        let x = (mx - cx) * scale * KM
        let z = -(my - cy) * scale * KM
        let [gi, gj] = toGrid(x, z)
        if (p.peak) {
          // Koordinaten auf den höchsten Rasterpunkt im Umkreis (~150 m) einrasten
          const r = Math.round((0.15 / size) * (N - 1))
          let best = -1
          for (let dj = -r; dj <= r; dj++)
            for (let di = -r; di <= r; di++) {
              const ii = gi + di
              const jj = gj + dj
              if (ii < 0 || jj < 0 || ii >= N || jj >= N) continue
              const v = heights[jj * N + ii]
              if (v > best) {
                best = v
                x = -half + (size * ii) / (N - 1)
                z = -half + (size * jj) / (N - 1)
              }
            }
          ;[gi, gj] = toGrid(x, z)
        }
        const y = yOf(heights[gj * N + gi]) + model.position.y
        const el = labelHost.querySelector<HTMLElement>(`[data-place="${p.name}"]`)
        return { pos: new THREE.Vector3(x, y, z), el, hidden: false }
      })

      // Kamera: aus Nordwesten (Ramsau) auf das Massiv
      controls.target.set(0, -0.1, 0)
      camera.position.set(-13.5, 10.5, -14)
      controls.update()

      // Verdeckung: Strahl vom Ort zur Kamera gegen das Höhenraster prüfen
      const terrainY = (x: number, z: number) => {
        const i = ((x + half) / size) * (N - 1)
        const j = ((z + half) / size) * (N - 1)
        if (i < 0 || j < 0 || i > N - 1 || j > N - 1) return -Infinity
        return yOf(heights[Math.round(j) * N + Math.round(i)]) + model.position.y
      }
      const step = new THREE.Vector3()
      const probe = new THREE.Vector3()
      const occluded = (p: THREE.Vector3) => {
        step.subVectors(camera.position, p)
        const len = step.length()
        step.divideScalar(len)
        for (let t = 0.12; t < len; t += 0.06) {
          probe.copy(p).addScaledVector(step, t)
          const ty = terrainY(probe.x, probe.z)
          if (ty === -Infinity && t > 0.5) return false // Strahl hat den Block verlassen
          if (probe.y < ty - 0.01) return true
        }
        return false
      }

      const v = new THREE.Vector3()
      let frame = 0
      const loop = () => {
        raf = requestAnimationFrame(loop)
        if (document.hidden) return
        controls.update()
        renderer.render(scene, camera)
        const w = host.clientWidth
        const h = host.clientHeight
        const checkOcclusion = frame++ % 6 === 0
        for (const a of anchors) {
          if (!a.el) continue
          if (checkOcclusion) a.hidden = occluded(a.pos)
          v.copy(a.pos).project(camera)
          const visible = v.z < 1 && !a.hidden
          a.el.style.opacity = visible ? "" : "0"
          a.el.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px)`
        }
      }
      loop()
      setReady(true)

      cleanups.push(() => {
        geo.dispose()
        wallGeo.dispose()
        tex.dispose()
        ;(surface.material as THREE.Material).dispose()
        sideMat?.dispose()
      })
    }

    build().catch((e) => {
      console.error("3D-Modell konnte nicht geladen werden", e)
      if (!disposed) setError(true)
    })

    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      window.clearTimeout(idleTimer)
      ro.disconnect()
      controls.dispose()
      cleanups.forEach((f) => f())
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [])

  return (
    <div className={cn("absolute inset-0", className)}>
      <div
        ref={hostRef}
        className={cn(
          "absolute inset-0 cursor-grab transition-opacity duration-1000 active:cursor-grabbing",
          ready ? "opacity-100" : "opacity-0",
        )}
      />
      <div
        ref={labelsRef}
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-1000",
          ready ? "opacity-100" : "opacity-0",
        )}
      >
        {PLACES.map((p) => (
          <div key={p.name} data-place={p.name} className="absolute top-0 left-0 transition-opacity duration-300 will-change-transform">
            <div className="flex -translate-x-1/2 -translate-y-full flex-col items-center pb-0.5">
              <span className={cn("text-[11px] leading-3.5 font-medium whitespace-nowrap", labelInk[theme].name)}>
                {p.name}
              </span>
              <span className={cn("text-[10px] leading-3 whitespace-nowrap tabular-nums", labelInk[theme].sub)}>
                {p.elevation.toLocaleString("de-DE")} m
              </span>
              <span className={cn("mt-1 h-3 w-px", labelInk[theme].tick, !p.peak && "h-2")} />
            </div>
          </div>
        ))}
      </div>
      {error && (
        <p className="absolute inset-x-0 bottom-6 text-center text-xs text-muted-foreground">
          3D-Modell konnte nicht geladen werden
        </p>
      )}
    </div>
  )
}
