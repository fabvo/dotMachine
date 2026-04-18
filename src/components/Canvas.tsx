import { useRef, useEffect, useCallback } from 'react'
import { useCanvas } from '../hooks/useCanvas'
import { usePresence } from '../hooks/usePresence'

interface CanvasProps {
  userId: string
  username: string
  selectedColor: string
  selectedSize: number
  onDotPlaced?: () => void
  onCanvasReady?: (exportFn: () => string | null) => void
  onDotCountChange?: (count: number) => void
}

export function Canvas({
  userId,
  username,
  selectedColor,
  selectedSize,
  onDotPlaced,
  onCanvasReady,
  onDotCountChange,
}: CanvasProps) {
  const overlayRef = useRef<HTMLCanvasElement>(null)
  const animFrameRef = useRef<number>(0)

  const {
    canvasRef,
    placeDot,
    canPlace,
    cooldownProgress,
    dotCount,
    isLoading,
    exportSnapshot,
  } = useCanvas({ userId, onDotPlaced })

  const { onlineUsers, updateCursor, drawCursors, userColor } = usePresence({
    userId,
    username,
    canvasRef,
  })

  // Callbacks nach oben
  useEffect(() => { onCanvasReady?.(exportSnapshot) }, [exportSnapshot, onCanvasReady])
  useEffect(() => { onDotCountChange?.(dotCount) }, [dotCount, onDotCountChange])

  // Overlay-Canvas synchron halten
  useEffect(() => {
    const mainCanvas = canvasRef.current
    const overlay = overlayRef.current
    if (!mainCanvas || !overlay) return

    const sync = () => {
      overlay.width = mainCanvas.width
      overlay.height = mainCanvas.height
      overlay.style.width = mainCanvas.style.width
      overlay.style.height = mainCanvas.style.height
    }

    const ro = new ResizeObserver(sync)
    ro.observe(mainCanvas)
    sync()
    return () => ro.disconnect()
  }, [canvasRef])

  // Cursor-Animation-Loop
  useEffect(() => {
    const overlay = overlayRef.current
    if (!overlay) return

    const tick = () => {
      const ctx = overlay.getContext('2d')
      if (ctx) drawCursors(ctx, overlay)
      animFrameRef.current = requestAnimationFrame(tick)
    }
    animFrameRef.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(animFrameRef.current)
  }, [drawCursors])

  const getCanvasCoords = useCallback((e: React.MouseEvent | React.TouchEvent): [number, number] => {
    const canvas = canvasRef.current
    if (!canvas) return [0, 0]
    const rect = canvas.getBoundingClientRect()
    const point = 'touches' in e ? e.touches[0] : e
    return [point.clientX - rect.left, point.clientY - rect.top]
  }, [canvasRef])

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    const [x, y] = getCanvasCoords(e)
    updateCursor(x, y)

    // Vorschau-Cursor aktualisieren
    const overlay = overlayRef.current
    if (!overlay) return
    overlay.style.cursor = canPlace ? 'crosshair' : 'not-allowed'
  }, [getCanvasCoords, updateCursor, canPlace])

  const handleClick = useCallback((e: React.MouseEvent) => {
    if (!canPlace) return
    const [x, y] = getCanvasCoords(e)
    placeDot(x, y, selectedColor, selectedSize)
  }, [canPlace, getCanvasCoords, placeDot, selectedColor, selectedSize])

  const handleTouch = useCallback((e: React.TouchEvent) => {
    e.preventDefault()
    if (!canPlace) return
    const [x, y] = getCanvasCoords(e)
    placeDot(x, y, selectedColor, selectedSize)
  }, [canPlace, getCanvasCoords, placeDot, selectedColor, selectedSize])

  return (
    <div className="canvas-container">
      {isLoading && (
        <div className="canvas-loading">
          <span>Leinwand wird geladen…</span>
        </div>
      )}

      <canvas ref={canvasRef} className="main-canvas" />
      <canvas
        ref={overlayRef}
        className="overlay-canvas"
        onMouseMove={handleMouseMove}
        onClick={handleClick}
        onTouchStart={handleTouch}
      />

      {/* Cooldown-Ring */}
      {!canPlace && (
        <div className="cooldown-overlay">
          <svg viewBox="0 0 36 36" className="cooldown-ring">
            <circle
              cx="18" cy="18" r="15"
              fill="none"
              stroke="rgba(255,255,255,0.15)"
              strokeWidth="2.5"
            />
            <circle
              cx="18" cy="18" r="15"
              fill="none"
              stroke="rgba(255,255,255,0.85)"
              strokeWidth="2.5"
              strokeDasharray={`${cooldownProgress * 94.25} 94.25`}
              strokeLinecap="round"
              transform="rotate(-90 18 18)"
            />
          </svg>
        </div>
      )}

      {/* User-Badges */}
      <div className="online-badges">
        {onlineUsers.slice(0, 8).map(u => (
          <div
            key={u.user_id}
            className="user-badge"
            style={{ background: u.color }}
            title={u.username}
          >
            {u.username.slice(0, 2)}
          </div>
        ))}
        <div className="user-badge own-badge" style={{ background: userColor }}>
          {username.slice(0, 2)}
        </div>
        <span className="online-count">
          {onlineUsers.length + 1} online
        </span>
      </div>
    </div>
  )
}
