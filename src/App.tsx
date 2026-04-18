import { useState, useCallback, useRef } from 'react'
import { Canvas } from './components/Canvas'
import { Toolbar } from './components/Toolbar'
import { SnapshotTimeline } from './components/SnapshotTimeline'
import { useSnapshots } from './hooks/useSnapshots'
import { generateUserId, generateUsername } from './lib/supabase'

// User-Session persistent im Browser speichern
function getOrCreateUser(): { userId: string; username: string } {
  const stored = localStorage.getItem('dm_user')
  if (stored) {
    try {
      return JSON.parse(stored)
    } catch {
      // ignore
    }
  }
  const user = { userId: generateUserId(), username: generateUsername() }
  localStorage.setItem('dm_user', JSON.stringify(user))
  return user
}

const USER = getOrCreateUser()

export default function App() {
  const [selectedColor, setSelectedColor] = useState('#0f0f0f')
  const [selectedSize, setSelectedSize] = useState(8)
  const [dotCount, setDotCount] = useState(0)
  const exportSnapshotRef = useRef<(() => string | null) | null>(null)

  const handleCanvasReady = useCallback((fn: () => string | null) => {
    exportSnapshotRef.current = fn
  }, [])

  const exportSnapshot = useCallback(() => {
    return exportSnapshotRef.current?.() ?? null
  }, [])

  const { snapshots, saveSnapshot, isSaving } = useSnapshots({
    exportSnapshot,
    dotCount,
  })

  return (
    <div className="app">
      <Toolbar
        selectedColor={selectedColor}
        selectedSize={selectedSize}
        onColorChange={setSelectedColor}
        onSizeChange={setSelectedSize}
        onSnapshot={saveSnapshot}
        dotCount={dotCount}
        username={USER.username}
        isSavingSnapshot={isSaving}
      />

      <div className="canvas-wrapper">
        <Canvas
          userId={USER.userId}
          username={USER.username}
          selectedColor={selectedColor}
          selectedSize={selectedSize}
          onCanvasReady={handleCanvasReady}
          onDotCountChange={setDotCount}
        />
      </div>

      <div className="footer">
        <SnapshotTimeline snapshots={snapshots} />
      </div>
    </div>
  )
}
