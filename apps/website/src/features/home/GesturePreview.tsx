import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type Ref,
  type TouchEvent,
  type WheelEvent,
} from 'react'
import { fetchPixabayReels, type PixabayReel } from './reels/pixabay'

interface GesturePreviewProps {
  ref?: Ref<HTMLDivElement>
}

function ReelVideo({
  src,
  isActive,
  isPaused,
}: {
  src: string
  isActive: boolean
  isPaused: boolean
}) {
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    if (isActive && !isPaused) {
      video.play().catch(() => {})
    } else {
      video.pause()
    }
  }, [isActive, isPaused])

  return (
    <video
      ref={videoRef}
      src={src}
      muted
      loop
      playsInline
      className="h-full w-full object-cover"
    />
  )
}

const SYNC_DURATION_MS = 900
const SYNC_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)'

export function GesturePreview({ ref }: GesturePreviewProps) {
  const interactionTimerRef = useRef<number | null>(null)
  const wheelCooldownRef = useRef(0)
  const touchStartYRef = useRef<number | null>(null)
  const stepIndexRef = useRef(0)
  const fetchingRef = useRef(false)
  const activeIndexRef = useRef(0)

  const [reels, setReels] = useState<PixabayReel[]>([])
  const [fetchStep, setFetchStep] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [activeIndex, setActiveIndex] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  const [userPausedAuto, setUserPausedAuto] = useState(false)

  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  )

  useEffect(() => {
    activeIndexRef.current = activeIndex
  }, [activeIndex])

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const loadStep = useCallback(async (targetStep: number) => {
    if (fetchingRef.current) return
    fetchingRef.current = true
    try {
      const nextReels = await fetchPixabayReels(targetStep)
      setReels((prev) => {
        const existingIds = new Set(prev.map((r) => r.id))
        const unique = nextReels.filter((r) => !existingIds.has(r.id))
        return [...prev, ...unique]
      })
      setFetchStep(targetStep + 1)
      setError(null)
    } catch (err) {
      const code = err instanceof Error ? err.message : 'FETCH_ERROR'
      if (code === 'MISSING_KEY') {
        setError(
          'Missing Pixabay API key. Set VITE_PIXABAY_API_KEY to load reels.'
        )
      } else if (code === 'RATE_LIMIT') {
        setError('Pixabay rate limit reached. Please try again shortly.')
      } else {
        setError('Unable to load Pixabay reels right now.')
      }
    } finally {
      setLoading(false)
      fetchingRef.current = false
    }
  }, [])

  useEffect(() => {
    loadStep(0)
  }, [loadStep])

  // Load next query/page before the list ends
  useEffect(() => {
    if (reels.length > 0 && activeIndex >= reels.length - 3) {
      loadStep(fetchStep)
    }
  }, [activeIndex, reels.length, fetchStep, loadStep])

  const pauseAutoFor8s = useCallback(() => {
    setUserPausedAuto(true)
    if (interactionTimerRef.current !== null) {
      window.clearTimeout(interactionTimerRef.current)
    }
    interactionTimerRef.current = window.setTimeout(() => {
      setUserPausedAuto(false)
    }, 8000)
  }, [])

  useEffect(() => {
    return () => {
      if (interactionTimerRef.current !== null) {
        window.clearTimeout(interactionTimerRef.current)
      }
    }
  }, [])

  const goToReel = useCallback(
    (nextIndex: number) => {
      if (reels.length === 0) return
      const clamped = Math.max(0, Math.min(nextIndex, reels.length - 1))
      activeIndexRef.current = clamped
      setActiveIndex(clamped)
    },
    [reels.length]
  )

  // Auto demo every 5.5s: up, up, down, repeat
  useEffect(() => {
    if (isPaused || userPausedAuto || reducedMotion || reels.length === 0) return

    const pattern: Array<'up' | 'down'> = ['up', 'up', 'down']

    const interval = window.setInterval(() => {
      const direction = pattern[stepIndexRef.current % pattern.length]
      stepIndexRef.current += 1

      const current = activeIndexRef.current
      const next =
        direction === 'up'
          ? Math.min(current + 1, reels.length - 1)
          : Math.max(0, current - 1)

      goToReel(next)
    }, 5500)

    return () => {
      window.clearInterval(interval)
    }
  }, [isPaused, userPausedAuto, reducedMotion, reels.length, goToReel])

  const handleWheel = (event: WheelEvent<HTMLDivElement>) => {
    if (Math.abs(event.deltaY) < 12) return
    const now = Date.now()
    if (now - wheelCooldownRef.current < 700) return
    wheelCooldownRef.current = now

    pauseAutoFor8s()
    if (event.deltaY > 0) {
      goToReel(activeIndexRef.current + 1)
    } else {
      goToReel(activeIndexRef.current - 1)
    }
  }

  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    touchStartYRef.current = event.touches[0]?.clientY ?? null
  }

  const handleTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    if (touchStartYRef.current === null) return
    const endY = event.changedTouches[0]?.clientY ?? touchStartYRef.current
    const diff = touchStartYRef.current - endY
    touchStartYRef.current = null

    if (Math.abs(diff) < 30) return
    pauseAutoFor8s()
    if (diff > 0) {
      goToReel(activeIndexRef.current + 1)
    } else {
      goToReel(activeIndexRef.current - 1)
    }
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      pauseAutoFor8s()
      goToReel(activeIndexRef.current + 1)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      pauseAutoFor8s()
      goToReel(activeIndexRef.current - 1)
    }
  }

  // Mount only previous, current, and next videos
  const mountedIndices = useMemo(() => {
    if (reels.length === 0) return []
    const indices: number[] = []
    if (activeIndex > 0) indices.push(activeIndex - 1)
    indices.push(activeIndex)
    if (activeIndex + 1 < reels.length) indices.push(activeIndex + 1)
    return indices
  }, [activeIndex, reels.length])

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative flex items-center justify-center">
        {/* Soft low-opacity light behind the phone only */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-4 rounded-full bg-primary/10 blur-3xl"
        />

        {/* Phone frame */}
        <div
          ref={ref}
          tabIndex={0}
          role="region"
          aria-label="AirScroll reel preview"
          onKeyDown={handleKeyDown}
          onWheel={handleWheel}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onClick={() => setIsPaused((prev) => !prev)}
          className="relative h-[min(68dvh,520px)] max-w-[calc(100vw-48px)] aspect-[9/16] cursor-pointer overflow-hidden rounded-3xl border-2 border-muted/30 bg-surface p-2 outline-none focus-visible:border-primary lg:h-[min(66dvh,520px)] lg:max-h-[calc(100dvh-144px)]"
        >
          <div className="relative h-full w-full overflow-hidden rounded-2xl bg-bg">
            {loading && reels.length === 0 && (
              <div className="flex h-full w-full items-center justify-center p-6 text-center text-sm text-muted">
                Loading reels...
              </div>
            )}

            {!loading && error && reels.length === 0 && (
              <div className="flex h-full w-full items-center justify-center p-6 text-center text-sm text-muted">
                {error}
              </div>
            )}

            {reels.length > 0 && (
              <div
                className="relative h-full w-full"
                style={{
                  transform: `translateY(-${activeIndex * 100}%)`,
                  transition: reducedMotion
                    ? 'none'
                    : `transform ${SYNC_DURATION_MS}ms ${SYNC_EASING}`,
                }}
              >
                {mountedIndices.map((idx) => {
                  const reel = reels[idx]
                  const isActive = idx === activeIndex
                  return (
                    <div
                      key={reel.id}
                      style={{ top: `${idx * 100}%` }}
                      className="absolute inset-x-0 h-full w-full overflow-hidden"
                    >
                      <ReelVideo
                        src={reel.videoUrl}
                        isActive={isActive}
                        isPaused={isPaused}
                      />

                      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1 bg-bg/75 px-4 py-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-medium text-text">
                            {reel.creatorName}
                          </span>
                          {isPaused && (
                            <span className="text-[11px] font-medium text-muted">
                              Paused
                            </span>
                          )}
                        </div>
                        <a
                          href="https://pixabay.com"
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="text-[11px] text-muted underline hover:text-text"
                        >
                          Videos from Pixabay
                        </a>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <p className="text-center text-xs text-muted">
        Animated demo. Camera control is coming next.
      </p>
    </div>
  )
}
