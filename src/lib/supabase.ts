import { createClient } from '@supabase/supabase-js'
import type { BrushColor } from '../types'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Supabase Umgebungsvariablen fehlen. Bitte .env.local anlegen (siehe .env.example)'
  )
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  realtime: {
    params: {
      eventsPerSecond: 20,
    },
  },
})

// Cooldown in Millisekunden zwischen zwei Punkten pro User
export const COOLDOWN_MS = 3000

// Snapshot-Intervall in Millisekunden (5 Minuten)
export const SNAPSHOT_INTERVAL_MS = 5 * 60 * 1000

// Maximale Punkte die beim Initialladen geladen werden
export const INITIAL_DOTS_LIMIT = 5000

export const BRUSH_COLORS: BrushColor[] = [
  { hex: '#0f0f0f', name: 'Schwarz' },
  { hex: '#e63946', name: 'Rot' },
  { hex: '#2563eb', name: 'Blau' },
  { hex: '#16a34a', name: 'Grün' },
  { hex: '#f59e0b', name: 'Amber' },
  { hex: '#db2777', name: 'Pink' },
  { hex: '#7c3aed', name: 'Lila' },
  { hex: '#0891b2', name: 'Cyan' },
  { hex: '#ea580c', name: 'Orange' },
  { hex: '#78716c', name: 'Grau' },
  { hex: '#ffffff', name: 'Weiß' },
]

// Farben die Nutzern für ihre Cursor-Anzeige zugewiesen werden
export const USER_PALETTE = [
  '#e63946', '#2563eb', '#16a34a', '#f59e0b',
  '#db2777', '#7c3aed', '#0891b2', '#ea580c',
  '#65a30d', '#0d9488', '#9333ea', '#c2410c',
]

export function getUserColor(userId: string): string {
  let hash = 0
  for (let i = 0; i < userId.length; i++) {
    hash = userId.charCodeAt(i) + ((hash << 5) - hash)
  }
  return USER_PALETTE[Math.abs(hash) % USER_PALETTE.length]
}

export function generateUserId(): string {
  return crypto.randomUUID()
}

export function generateUsername(): string {
  const adjectives = ['Stiller', 'Wilder', 'Freier', 'Roter', 'Blauer', 'Grüner', 'Kleiner', 'Großer', 'Leiser', 'Heller']
  const nouns = ['Pinsel', 'Strich', 'Punkt', 'Kreis', 'Fleck', 'Linie', 'Form', 'Klecks', 'Faden', 'Schatten']
  const adj = adjectives[Math.floor(Math.random() * adjectives.length)]
  const noun = nouns[Math.floor(Math.random() * nouns.length)]
  const num = Math.floor(Math.random() * 99) + 1
  return `${adj}${noun}${num}`
}
