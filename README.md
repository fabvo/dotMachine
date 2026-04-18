# Zeichenmaschine

Eine kollaborative Echtzeit-Zeichenleinwand. Mehrere Nutzer setzen gleichzeitig Punkte auf einer gemeinsamen Leinwand – verbunden über Supabase Realtime.

---

## Tech Stack

| Schicht | Technologie |
|---|---|
| Frontend | React 18 + TypeScript + Vite |
| Realtime & DB | Supabase (Postgres + Realtime + Presence) |
| Hosting Frontend | Vercel |
| Hosting Backend | Supabase (managed, kein eigener Server) |

---

## Voraussetzungen

- [Node.js](https://nodejs.org/) v18 oder neuer
- [Git](https://git-scm.com/)
- Ein kostenloses [Supabase-Konto](https://supabase.com)
- Ein kostenloses [Vercel-Konto](https://vercel.com)

---

## Schritt 1 – Repository klonen & Dependencies installieren

```bash
git clone https://github.com/DEIN_USERNAME/drawing-machine.git
cd drawing-machine
npm install
```

---

## Schritt 2 – Supabase Projekt anlegen

1. Gehe zu [supabase.com](https://supabase.com) → **New Project**
2. Gib einen Namen ein (z.B. `zeichenmaschine`) und wähle eine Region (Frankfurt = `eu-central-1`)
3. Warte bis das Projekt hochgefahren ist (~1-2 Minuten)

### Datenbank einrichten

1. Im Supabase Dashboard: **SQL Editor** → **New Query**
2. Inhalt von `supabase/setup.sql` vollständig hineinkopieren
3. Auf **Run** klicken
4. Prüfen ob im **Table Editor** die Tabellen `dots` und `snapshots` erscheinen

### API Keys holen

1. Im Supabase Dashboard: **Settings** → **API**
2. Notiere dir:
   - **Project URL** (z.B. `https://abc123.supabase.co`)
   - **anon public** Key (langer JWT-String)

---

## Schritt 3 – Umgebungsvariablen setzen

```bash
cp .env.example .env.local
```

Datei `.env.local` öffnen und ausfüllen:

```env
VITE_SUPABASE_URL=https://DEINE_PROJEKT_ID.supabase.co
VITE_SUPABASE_ANON_KEY=DEIN_ANON_KEY
```

> ⚠️ `.env.local` niemals in Git committen! Sie steht bereits in `.gitignore`.

---

## Schritt 4 – Lokal starten

```bash
npm run dev
```

Öffne [http://localhost:5173](http://localhost:5173) in zwei verschiedenen Browser-Tabs um Multiplayer zu testen.

---

## Schritt 5 – Auf Vercel deployen

### Option A: Über Vercel Dashboard (empfohlen)

1. Gehe zu [vercel.com](https://vercel.com) → **New Project**
2. GitHub-Repository importieren
3. **Framework Preset** wird automatisch als **Vite** erkannt
4. Unter **Environment Variables** hinzufügen:
   - `VITE_SUPABASE_URL` → deine Supabase URL
   - `VITE_SUPABASE_ANON_KEY` → dein Anon Key
5. **Deploy** klicken
6. Deine App ist unter `https://drawing-machine-xxx.vercel.app` erreichbar

### Option B: Über Vercel CLI

```bash
npm install -g vercel
vercel login
vercel --prod
# Umgebungsvariablen werden interaktiv abgefragt
```

### Automatische Deploys

Nach dem ersten Setup: Jeder `git push` auf den `main`-Branch deployed automatisch.

```bash
git add .
git commit -m "feat: neue farben"
git push origin main
# → Vercel deployed automatisch in ~30 Sekunden
```

---

## Supabase Realtime – Kapazität für 100 Nutzer

Das kostenlose Supabase-Tier reicht für den Workshop-Einsatz:

| Ressource | Free Tier | 100 gleichzeitige Nutzer |
|---|---|---|
| Realtime Verbindungen | 200 concurrent | ✅ ausreichend |
| DB Größe | 500 MB | ✅ ausreichend |
| Bandwidth | 5 GB/Monat | ✅ ausreichend |
| API Requests | unbegrenzt | ✅ |

Für dauerhaften Betrieb mit >100 Nutzern → **Supabase Pro** ($25/Monat).

---

## Snapshots – Strategie & Speicher

### Aktuelle Implementierung (Base64 in Postgres)
Funktioniert gut für ≤100 Snapshots. Ein Canvas-PNG bei 1920×1080 ist unkomprimiert ~6MB als Base64.

### Empfehlung für mehr Snapshots: Supabase Storage

1. In Supabase Dashboard: **Storage** → **New Bucket** → Name: `snapshots`, Public: ja
2. In `useSnapshots.ts` die `saveSnapshot`-Funktion anpassen:

```typescript
// Statt image_data_url in DB speichern:
const blob = await (await fetch(dataUrl)).blob()
const fileName = `snapshot-${Date.now()}.png`

const { data: upload } = await supabase.storage
  .from('snapshots')
  .upload(fileName, blob, { contentType: 'image/png' })

const { data: url } = supabase.storage
  .from('snapshots')
  .getPublicUrl(fileName)

// Dann nur die URL speichern:
await supabase.from('snapshots').insert([{
  storage_path: url.publicUrl,
  dot_count: dotCountRef.current,
}])
```

Storage kostet ~$0.021 pro GB/Monat – für 100 Snapshots à 300KB ≈ 30MB ≈ $0.001/Monat.

### Zeitintervall ändern

In `src/lib/supabase.ts`:
```typescript
export const SNAPSHOT_INTERVAL_MS = 5 * 60 * 1000 // 5 Minuten (Standard)
export const SNAPSHOT_INTERVAL_MS = 10 * 60 * 1000 // 10 Minuten
export const SNAPSHOT_INTERVAL_MS = 60 * 60 * 1000 // 1 Stunde
```

---

## Canvas zurücksetzen

Im Supabase SQL Editor ausführen:

```sql
SELECT reset_canvas();
```

---

## Monitoring

Im Supabase SQL Editor:

```sql
-- Aktuelle Statistiken
SELECT * FROM canvas_stats;

-- Aktivste Nutzer
SELECT user_id, COUNT(*) as punkte
FROM dots
GROUP BY user_id
ORDER BY punkte DESC
LIMIT 10;

-- Punkte pro Stunde (letzte 24h)
SELECT
  date_trunc('hour', created_at) AS stunde,
  COUNT(*) AS punkte
FROM dots
WHERE created_at > now() - INTERVAL '24 hours'
GROUP BY stunde
ORDER BY stunde;
```

---

## Projektstruktur

```
drawing-machine/
├── public/
│   └── favicon.svg
├── src/
│   ├── components/
│   │   ├── Canvas.tsx          ← Haupt-Canvas + Overlay für Cursor
│   │   ├── Toolbar.tsx         ← Farbwahl, Größe, Controls
│   │   └── SnapshotTimeline.tsx ← Verlauf & Snapshot-Viewer
│   ├── hooks/
│   │   ├── useCanvas.ts        ← Zeichenlogik + Realtime dots
│   │   ├── usePresence.ts      ← Live-Cursor anderer Nutzer
│   │   └── useSnapshots.ts     ← Periodische Snapshots
│   ├── lib/
│   │   └── supabase.ts         ← Client + Konstanten
│   ├── types/
│   │   └── index.ts            ← TypeScript Interfaces
│   ├── App.tsx
│   ├── main.tsx
│   └── styles.css
├── supabase/
│   └── setup.sql               ← DB Setup (einmalig ausführen)
├── .env.example
├── .gitignore
├── vercel.json
├── vite.config.ts
└── package.json
```

---

## Erweiterungsideen

- **Brush-Formen**: Quadrat, Dreieck, Kreuz
- **Undo**: Letzten eigenen Punkt löschen
- **Zeitlapse-Export**: Alle Snapshots als GIF rendern (z.B. mit `gifenc`)
- **Rooms**: Mehrere Canvas-Räume mit unterschiedlichen Links
- **Cooldown anpassen**: Pro-Nutzer oder nach Aktivität dynamisch

---

## Lizenz

MIT – für den Hochschul-Workshop frei verwendbar.
