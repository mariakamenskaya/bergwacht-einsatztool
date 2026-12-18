# Bergwacht Ramsau – Einsatzleitung (Prototyp)

Desktop-Prototyp für Sucheinsätze am Watzmann. React 19, Vite, Tailwind v4, shadcn (Base UI), MapLibre, three.js.

## Entwicklung

```bash
npm install
npm run dev
```

## Build

```bash
npm run build      # Typprüfung + Produktions-Build nach dist/
npm run preview    # Build lokal ansehen (http://localhost:4173)
```

## Deployment

`dist/` ist eine rein statische Seite und läuft auf jedem Webhost (Netlify, Vercel, GitHub Pages, eigener Server).
Einfach den Inhalt von `dist/` hochladen.

- Die Pfade sind relativ (`base: './'`), die Seite funktioniert also auch in einem Unterordner.
- Navigation läuft über den Hash, es ist keine Server-Weiterleitung nötig.
- Direktlinks: `#alarm` öffnet die Nachalarmierung (Screen 2), `#karte` die Einsatzkarte (Screen 3).
- Shift + A löst die Alarmierung erneut aus.

Die Karte lädt Kacheln zur Laufzeit von externen Diensten (basemap.de, OpenTopoMap, Bayern DOP40, AWS Terrain Tiles).
Der Rechner, auf dem präsentiert wird, braucht also Internet. Das 3D-Modell auf der Übersicht und die
Erreichbarkeitsberechnung nutzen lokale Daten aus `public/terrain/`.
