import { useState } from 'react'
import { BRUSH_COLORS } from '../lib/supabase'
import type { BrushColor } from '../types'

interface ToolbarProps {
  selectedColor: string
  selectedSize: number
  onColorChange: (color: string) => void
  onSizeChange: (size: number) => void
  onSnapshot: () => void
  dotCount: number
  username: string
  isSavingSnapshot: boolean
}

export function Toolbar({
  selectedColor,
  selectedSize,
  onColorChange,
  onSizeChange,
  onSnapshot,
  dotCount,
  username,
  isSavingSnapshot,
}: ToolbarProps) {
  const [showInfo, setShowInfo] = useState(false)

  return (
    <div className="toolbar">
      <div className="toolbar-left">
        <div className="brand">
          <span className="brand-title">Zeichenmaschine</span>
          <span className="brand-user">/{username}</span>
        </div>
      </div>

      <div className="toolbar-center">
        {/* Farbpalette */}
        <div className="color-palette" role="group" aria-label="Farben">
          {BRUSH_COLORS.map((c: BrushColor) => (
            <button
              key={c.hex}
              className={`color-btn ${selectedColor === c.hex ? 'active' : ''}`}
              style={{
                background: c.hex,
                border: c.hex === '#ffffff'
                  ? '1.5px solid rgba(0,0,0,0.2)'
                  : selectedColor === c.hex
                    ? '2px solid rgba(255,255,255,0.9)'
                    : '2px solid transparent',
              }}
              onClick={() => onColorChange(c.hex)}
              aria-label={c.name}
              title={c.name}
            />
          ))}
        </div>

        {/* Größe */}
        <div className="size-control">
          <span className="size-label">⌀</span>
          <input
            type="range"
            min={3}
            max={30}
            step={1}
            value={selectedSize}
            onChange={e => onSizeChange(Number(e.target.value))}
            className="size-slider"
            aria-label="Pinselgröße"
          />
          <span className="size-value">{selectedSize}</span>
        </div>
      </div>

      <div className="toolbar-right">
        <span className="dot-count">{dotCount.toLocaleString('de')} Punkte</span>

        <button
          className="snapshot-btn"
          onClick={onSnapshot}
          disabled={isSavingSnapshot}
          title="Snapshot speichern"
        >
          {isSavingSnapshot ? '…' : '◎'}
        </button>

        <button
          className="info-btn"
          onClick={() => setShowInfo(v => !v)}
          title="Info"
        >
          ?
        </button>
      </div>

      {showInfo && (
        <div className="info-panel">
          <button className="info-close" onClick={() => setShowInfo(false)}>×</button>
          <p><strong>Zeichenmaschine</strong> — ein kollaboratives Kunstprojekt.</p>
          <p>Klicke auf die Leinwand um einen Punkt zu setzen. Zwischen jedem Punkt gibt es eine kurze Pause.</p>
          <p>Alle Nutzer teilen dieselbe Leinwand in Echtzeit.</p>
        </div>
      )}
    </div>
  )
}
