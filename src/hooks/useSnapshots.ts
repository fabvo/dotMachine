import { useEffect, useRef, useCallback, useState } from 'react'
import { supabase, SNAPSHOT_INTERVAL_MS } from '../lib/supabase'
import type { Snapshot } from '../types'

interface UseSnapshotsOptions {
  exportSnapshot: () => string | null
  dotCount: number
  enabled?: boolean
}

export function useSnapshots({ exportSnapshot, dotCount, enabled = true }: UseSnapshotsOptions) {
  const [snapshots, setSnapshots] = useState<Snapshot[]>([])
  const [isSaving, setIsSaving] = useState(false)
  const lastSnapshotTimeRef = useRef<number>(0)
  const dotCountRef = useRef(dotCount)

  useEffect(() => { dotCountRef.current = dotCount }, [dotCount])

  const saveSnapshot = useCallback(async () => {
    const dataUrl = exportSnapshot()
    if (!dataUrl) return

    setIsSaving(true)
    try {
      // Snapshot als Base64 in Supabase speichern
      // Für Produktion: lieber Supabase Storage (Bucket) nutzen
      const { data, error } = await supabase
        .from('snapshots')
        .insert([{
          image_data_url: dataUrl,
          dot_count: dotCountRef.current,
        }])
        .select()
        .single()

      if (error) {
        console.error('Snapshot-Fehler:', error)
      } else if (data) {
        setSnapshots(prev => [...prev, data as Snapshot])
        console.log('Snapshot gespeichert:', new Date().toLocaleTimeString())
      }
    } finally {
      setIsSaving(false)
    }
  }, [exportSnapshot])

  // Snapshots laden
  useEffect(() => {
    const loadSnapshots = async () => {
      const { data } = await supabase
        .from('snapshots')
        .select('id, dot_count, created_at')
        .order('created_at', { ascending: false })
        .limit(50)

      if (data) setSnapshots(data as Snapshot[])
    }
    loadSnapshots()
  }, [])

  // Periodischer Snapshot-Timer
  useEffect(() => {
    if (!enabled) return

    const interval = setInterval(() => {
      const now = Date.now()
      if (now - lastSnapshotTimeRef.current >= SNAPSHOT_INTERVAL_MS) {
        lastSnapshotTimeRef.current = now
        saveSnapshot()
      }
    }, 60_000) // Prüft jede Minute

    return () => clearInterval(interval)
  }, [enabled, saveSnapshot])

  return { snapshots, saveSnapshot, isSaving }
}
