export interface PixabayReel {
  id: number
  videoUrl: string
  creatorName: string
  pageUrl: string
}

interface PixabayVideoVariant {
  url: string
}

interface PixabayHit {
  id: number
  pageURL: string
  user: string
  videos: {
    small?: PixabayVideoVariant
    medium?: PixabayVideoVariant
  }
}

interface PixabayResponse {
  hits: PixabayHit[]
}

const QUERIES = ['nature', 'ocean', 'city', 'travel', 'animals']
const CACHE_TTL_MS = 24 * 60 * 60 * 1000
const CACHE_PREFIX = 'airscroll_pixabay_v1_'

export function getQueryForStep(step: number): { query: string; page: number } {
  const query = QUERIES[step % QUERIES.length]
  const page = Math.floor(step / QUERIES.length) + 1
  return { query, page }
}

function readCache(key: string): PixabayReel[] | null {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + key)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { ts: number; data: PixabayReel[] }
    if (Date.now() - parsed.ts > CACHE_TTL_MS) {
      localStorage.removeItem(CACHE_PREFIX + key)
      return null
    }
    return parsed.data
  } catch {
    return null
  }
}

function writeCache(key: string, data: PixabayReel[]): void {
  try {
    localStorage.setItem(
      CACHE_PREFIX + key,
      JSON.stringify({ ts: Date.now(), data })
    )
  } catch {
    // Ignore storage quota or privacy mode errors
  }
}

export async function fetchPixabayReels(step: number): Promise<PixabayReel[]> {
  const { query, page } = getQueryForStep(step)
  const cacheKey = `${query}_${page}`
  const cached = readCache(cacheKey)
  if (cached) return cached

  const apiKey = import.meta.env.VITE_PIXABAY_API_KEY
  if (!apiKey) {
    throw new Error('MISSING_KEY')
  }

  const response = await fetch(
    `https://pixabay.com/api/videos/?key=${encodeURIComponent(apiKey)}&q=${encodeURIComponent(query)}&page=${page}&per_page=10`
  )

  if (response.status === 429) {
    throw new Error('RATE_LIMIT')
  }

  if (!response.ok) {
    throw new Error('FETCH_ERROR')
  }

  const data: PixabayResponse = await response.json()
  const reels: PixabayReel[] = []

  for (const hit of data.hits) {
    const videoUrl = hit.videos.small?.url || hit.videos.medium?.url
    if (!videoUrl) continue
    reels.push({
      id: hit.id,
      videoUrl,
      creatorName: hit.user,
      pageUrl: hit.pageURL,
    })
  }

  writeCache(cacheKey, reels)
  return reels
}
