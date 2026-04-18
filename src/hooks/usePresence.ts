import { useEffect, useRef, useState, useCallback } from 'react'
import { supabase, getUserColor } from '../lib/supabase'
import type { PresenceState } from '../types'

interface UsePresenceOptions {
  userId: string
  username: string
  canvasRef: React.RefObject<HTMLCanvasElement>
}

export function usePresence({ userId, username, canvasRef }: UsePresenceOptions) {
  const [onlineUsers, setOnlineUsers] = useState<PresenceState[]>([])
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null)
  const cursorThrottleRef = useRef<number>(0)

  useEffect(() => {
    const color = getUserColor(userId)
    const channel = supabase.channel('presence', {
      config: { presence: { key: userId } },
    })

    channelRef.current = channel

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState<PresenceState>()
        const users = Object.values(state)
          .flat()
          .filter((u) => u.user_id !== userId)
        setOnlineUsers(users)
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({
            user_id: userId,
            username,
            color,
            online_at: new Date().toISOString(),
          } satisfies PresenceState)
        }
      })

    return () => { supabase.removeChannel(channel) }
  }, [userId, username])

  const updateCursor = useCallback((x: number, y: number) => {
    const now = Date.now()
    if (now - cursorThrottleRef.current < 50) return // 20fps max
    cursorThrottleRef.current = now

    channelRef.current?.track({
      user_id: userId,
      username,
      color: getUserColor(userId),
      cursor_x: Math.round(x),
      cursor_y: Math.round(y),
      online_at: new Date().toISOString(),
    } satisfies PresenceState)
  }, [userId, username])

  // Fremde Cursor auf den Canvas zeichnen
  const drawCursors = useCallback((
    ctx: CanvasRenderingContext2D,
    overlayCanvas: HTMLCanvasElement,
  ) => {
    const dpr = window.devicePixelRatio || 1
    const w = overlayCanvas.width / dpr
    const h = overlayCanvas.height / dpr

    ctx.clearRect(0, 0, w, h)

    onlineUsers.forEach((user) => {
      if (user.cursor_x === undefined || user.cursor_y === undefined) return
      const x = user.cursor_x
      const y = user.cursor_y

      // Kreis
      ctx.save()
      ctx.beginPath()
      ctx.arc(x, y, 6, 0, Math.PI * 2)
      ctx.fillStyle = user.color
      ctx.fill()
      ctx.restore()

      // Name
      ctx.save()
      ctx.font = '500 11px "IBM Plex Mono", monospace'
      const text = user.username
      const metrics = ctx.measureText(text)
      const px = Math.min(x + 10, w - metrics.width - 8)
      const py = Math.max(y - 10, 16)

      ctx.fillStyle = user.color
      ctx.fillRect(px - 3, py - 11, metrics.width + 6, 15)
      ctx.fillStyle = '#fff'
      ctx.fillText(text, px, py)
      ctx.restore()
    })
  }, [onlineUsers])

  return { onlineUsers, updateCursor, drawCursors, userColor: getUserColor(userId) }
}
