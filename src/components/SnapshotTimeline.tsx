import { useState } from 'react'
import { supabase } from '../lib/supabase'
import type { Snapshot } from '../types'

interface SnapshotTimelineProps {
  snapshots: Snapshot[]
}

export function SnapshotTimeline({ snapshots }: SnapshotTimelineProps) {
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState<Snapshot | null>(null)
  const [loading, setLoading] = useState(false)

  const loadFull = async (snap: Snapshot) => {
    if (snap.image_data_url && snap.image_data_url.length > 100) {
      setSelected(snap)
      return
    }
    setLoading(true)
    const { data } = await supabase
      .from('snapshots')
      .select('*')
      .eq('id', snap.id)
      .single()
    setLoading(false)
    if (data) setSelected(data as Snapshot)
  }

  if (!open) {
    return (
      <button className="timeline-toggle" onClick={() => setOpen(true)}>
        Zeitstrahl ({snapshots.length})
      </button>
    )
  }

  return (
    <div className="timeline-panel">
      <div className="timeline-header">
        <span className="timeline-title">Verlauf</span>
        <button className="timeline-close" onClick={() => setOpen(false)}>×</button>
      </div>

      {snapshots.length === 0 ? (
        <p className="timeline-empty">Noch keine Snapshots. Der erste wird automatisch nach 5 Minuten erstellt.</p>
      ) : (
        <div className="timeline-list">
          {snapshots.map(snap => (
            <button
              key={snap.id}
              className="timeline-item"
              onClick={() => loadFull(snap)}
            >
              <span className="timeline-time">
                {new Date(snap.created_at).toLocaleTimeString('de', {
                  hour: '2-digit', minute: '2-digit',
                })}
              </span>
              <span className="timeline-dots">{snap.dot_count.toLocaleString('de')} Punkte</span>
            </button>
          ))}
        </div>
      )}

      {selected && (
        <div className="timeline-modal" onClick={() => setSelected(null)}>
          <div className="timeline-modal-inner" onClick={e => e.stopPropagation()}>
            <button className="timeline-close" onClick={() => setSelected(null)}>×</button>
            <p className="timeline-modal-meta">
              {new Date(selected.created_at).toLocaleString('de')} · {selected.dot_count.toLocaleString('de')} Punkte
            </p>
            {loading ? (
              <p>Lädt…</p>
            ) : (
              <img
                src={selected.image_data_url}
                alt="Snapshot"
                className="timeline-img"
              />
            )}
            <a
              href={selected.image_data_url}
              download={`snapshot-${selected.created_at}.png`}
              className="timeline-download"
            >
              ↓ PNG herunterladen
            </a>
          </div>
        </div>
      )}
    </div>
  )
}
