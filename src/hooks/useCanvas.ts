import { useEffect, useRef, useCallback, useState } from 'react'
import { supabase, COOLDOWN_MS, INITIAL_DOTS_LIMIT } from '../lib/supabase'
import type { Dot } from '../types'

interface UseCanvasOptions {
  userId: string
  onDotPlaced?: () => void
}

export function useCanvas(options: UseCanvasOptions) {
  const { userId, onDotPlaced } = options
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const dotsRef = useRef<Map<string, Dot>>(new Map())
  const [dotCount, setDotCount] = useState(0)
  const [canPlace, setCanPlace] = useState(true)
  const [cooldownProgress, setCooldownProgress] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const cooldownRafRef = useRef<number>(0)
  const cooldownStartRef = useRef<number>(0)

  // ─── Canvas helpers ────────────────────────────────────────────────────────

  const getCtx = useCallback(() => {
    return canvasRef.current?.getContext('2d') ?? null
  }, [])

  const drawDot = useCallback((dot: Dot) => {
    const ctx = getCtx()
    if (!ctx) return
    ctx.save()
    ctx.beginPath()
    ctx.arc(dot.x, dot.y, dot.size / 2, 0, Math.PI * 2)
    ctx.fillStyle = dot.color
    ctx.fill()
    ctx.restore()
  }, [getCtx])

  const redrawAll = useCallback(() => {
    const canvas = canvasRef.current
    const ctx = getCtx()
    if (!canvas || !ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    dotsRef.current.forEach(dot => drawDot(dot))
  }, [getCtx, drawDot])

  // ─── Resize ────────────────────────────────────────────────────────────────

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const resize = () => {
      const parent = canvas.parentElement
      if (!parent) return
      const dpr = window.devicePixelRatio || 1
      const w = parent.clientWidth
      const h = parent.clientHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      canvas.style.width = w + 'px'
      canvas.style.height = h + 'px'
      const ctx = canvas.getContext('2d')
      if (ctx) ctx.scale(dpr, dpr)
      redrawAll()
    }

    const ro = new ResizeObserver(resize)
    ro.observe(canvas.parentElement!)
    resize()
    return () => ro.disconnect()
  }, [redrawAll])

  // ─── Load initial dots ─────────────────────────────────────────────────────

  useEffect(() => {
    const loadDots = async () => {
      setIsLoading(true)
      const { data, error } = await supabase
        .from('dots')
        .select('*')
        .order('created_at', { ascending: true })
        .limit(INITIAL_DOTS_LIMIT)

      if (error) {
        console.error('Fehler beim Laden der Punkte:', error)
        setIsLoading(false)
        return
      }

      dotsRef.current.clear()
      data?.forEach((dot: Dot) => {
        dotsRef.current.set(dot.id, dot)
      })
      setDotCount(dotsRef.current.size)
      redrawAll()
      setIsLoading(false)
    }

    loadDots()
  }, [redrawAll])

  // ─── Realtime subscription ─────────────────────────────────────────────────

  useEffect(() => {
    const channel = supabase
      .channel('dots-realtime')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'dots' },
        (payload) => {
          const dot = payload.new as Dot
          // Eigene Punkte wurden beim Platzieren direkt gezeichnet
          if (dot.user_id === userId) return
          dotsRef.current.set(dot.id, dot)
          drawDot(dot)
          setDotCount(dotsRef.current.size)
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'dots' },
        () => {
          // Canvas wurde geleert
          dotsRef.current.clear()
          setDotCount(0)
          redrawAll()
        }
      )
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [userId, drawDot, redrawAll])

  // ─── Cooldown ──────────────────────────────────────────────────────────────

  const startCooldown = useCallback(() => {
    setCanPlace(false)
    cooldownStartRef.current = performance.now()

    const tick = () => {
      const elapsed = performance.now() - cooldownStartRef.current
      const progress = Math.min(elapsed / COOLDOWN_MS, 1)
      setCooldownProgress(progress)

      if (progress < 1) {
        cooldownRafRef.current = requestAnimationFrame(tick)
      } else {
        setCanPlace(true)
        setCooldownProgress(0)
      }
    }
    cooldownRafRef.current = requestAnimationFrame(tick)
  }, [])

  useEffect(() => {
    return () => {
      if (cooldownRafRef.current) cancelAnimationFrame(cooldownRafRef.current)
    }
  }, [])

  // ─── Place dot ─────────────────────────────────────────────────────────────

  const placeDot = useCallback(async (x: number, y: number, color: string, size: number) => {
    if (!canPlace) return

    const newDot: Omit<Dot, 'id' | 'created_at'> = {
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
      color,
      size,
      user_id: userId,
    }

    // Optimistisch direkt zeichnen
    const tempId = crypto.randomUUID()
    const tempDot: Dot = { ...newDot, id: tempId, created_at: new Date().toISOString() }
    dotsRef.current.set(tempId, tempDot)
    drawDot(tempDot)
    setDotCount(dotsRef.current.size)
    startCooldown()
    onDotPlaced?.()

    // In DB speichern
    const { data, error } = await supabase
      .from('dots')
      .insert([newDot])
      .select()
      .single()

    if (error) {
      console.error('Fehler beim Speichern:', error)
      // Rollback
      dotsRef.current.delete(tempId)
      setDotCount(dotsRef.current.size)
      redrawAll()
    } else if (data) {
      // Temp-ID durch echte ID ersetzen
      dotsRef.current.delete(tempId)
      dotsRef.current.set(data.id, data)
    }
  }, [canPlace, userId, drawDot, startCooldown, redrawAll, onDotPlaced])

  // ─── Snapshot export ───────────────────────────────────────────────────────

  const exportSnapshot = useCallback((): string | null => {
    return canvasRef.current?.toDataURL('image/png') ?? null
  }, [])

  return {
    canvasRef,
    placeDot,
    canPlace,
    cooldownProgress,
    dotCount,
    isLoading,
    exportSnapshot,
  }
}
