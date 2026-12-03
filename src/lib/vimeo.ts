// SERVER ONLY (reads VIMEO_ACCESS_TOKEN) — never import from a client component.
//
// The one place that talks to the Vimeo API. Lessons live in Vimeo "projects"
// (folders). Responses are trimmed with `fields=` and cached by Next's data
// cache (`next: { revalidate }`), so pages can call these on every request.
// Callers go through src/lib/folders.ts, which shapes the result for the site.

const VIMEO_API_URL = 'https://api.vimeo.com'
const VIMEO_TIMEOUT_MS = 8000
const PAGE_SIZE = 100
/** Safety stop for paginated lists (PAGE_SIZE × MAX_PAGES items). */
const MAX_PAGES = 10
/** Next data-cache tag on every Vimeo response — `revalidateTag(VIMEO_CACHE_TAG, …)` drops them all. */
export const VIMEO_CACHE_TAG = 'vimeo-library'

/** VIMEO_ACCESS_TOKEN is missing. */
export class VimeoConfigError extends Error {}

/** Vimeo answered with a non-2xx status. */
export class VimeoError extends Error {
  constructor(
    public status: number,
    path: string,
  ) {
    super(`Vimeo API error ${status} for ${path.split('?')[0]}`)
  }
}

/** A Vimeo project (folder), as returned by /me/projects. */
export interface VimeoProject {
  uri: string
  name: string
  created_time: string
  modified_time: string
  /** Videos directly inside the folder */
  videoCount: number
  /** Names of the parent folders, nearest first */
  ancestors: string[]
}

/** A lesson video, normalised for the site. */
export interface Lesson {
  /** Vimeo video id (digits only) */
  id: string
  title: string
  description: string
  /** Seconds */
  duration: number
  /** ISO date the video was uploaded */
  createdAt: string
  /** Card thumbnail on i.vimeocdn.com (≥ 960px wide; the frame's own shape for vertical videos), or null */
  thumbnail: string | null
  /** Large still for the player's poster state and folder covers (up to 1920px), or null */
  poster: string | null
  /** Pixel size of the video itself (0 when Vimeo did not report it) */
  width: number
  height: number
}

type RawProject = {
  uri?: string
  name?: string
  created_time?: string
  modified_time?: string
  metadata?: {
    connections?: {
      videos?: { total?: number }
      ancestor_path?: { name?: string }[]
    }
  }
}

type RawVideo = {
  uri?: string
  name?: string
  description?: string | null
  duration?: number
  created_time?: string
  width?: number | null
  height?: number | null
  /** 'available' once transcoded; 'uploading' | 'transcoding' | 'transcode_starting' | '…_error' before that */
  status?: string
  is_playable?: boolean
  pictures?: { sizes?: { width?: number; link?: string }[] } | null
  /** null when the video sits outside every folder */
  parent_folder?: { uri?: string } | null
}

type Page<T> = { data?: T[]; paging?: { next?: string | null } }

const PROJECT_FIELDS = [
  'uri',
  'name',
  'created_time',
  'modified_time',
  'metadata.connections.videos.total',
  'metadata.connections.ancestor_path',
].join(',')

const VIDEO_FIELDS = [
  'uri',
  'name',
  'description',
  'duration',
  'created_time',
  'width',
  'height',
  'status',
  'is_playable',
  'pictures.sizes.width',
  'pictures.sizes.link',
].join(',')

async function vimeoGet<T>(path: string, revalidate: number): Promise<T> {
  const token = process.env.VIMEO_ACCESS_TOKEN
  if (!token) throw new VimeoConfigError('Vimeo access token not configured')

  const response = await fetch(`${VIMEO_API_URL}${path}`, {
    headers: { Authorization: `bearer ${token}`, Accept: 'application/vnd.vimeo.*+json;version=3.4' },
    signal: AbortSignal.timeout(VIMEO_TIMEOUT_MS),
    ...(revalidate > 0 ? { next: { revalidate, tags: [VIMEO_CACHE_TAG] } } : { cache: 'no-store' as const }),
  })
  if (!response.ok) throw new VimeoError(response.status, path)
  return (await response.json()) as T
}

/** Follows `paging.next` until the list ends. */
async function vimeoList<T>(path: string, revalidate: number): Promise<T[]> {
  const items: T[] = []
  let next: string | null = path
  for (let page = 0; next && page < MAX_PAGES; page++) {
    const body: Page<T> = await vimeoGet<Page<T>>(next, revalidate)
    items.push(...(body.data ?? []))
    next = body.paging?.next ?? null
  }
  return items
}

/** "/videos/123456" → "123456" */
export function vimeoIdFromUri(uri: string): string {
  return uri.split('/').pop() ?? ''
}

type Size = { width: number; link: string }

function pictureSizes(pictures: RawVideo['pictures']): Size[] {
  return (pictures?.sizes ?? [])
    .filter((s): s is Size => Boolean(s.link && s.width))
    .sort((a, b) => a.width - b.width)
}

/**
 * Vimeo's listed sizes are always 16:9 and pad a vertical video with black
 * bars (`r=pad`). The same CDN path serves any size un-padded, so for a
 * vertical video we ask for the frame in its own shape instead.
 */
function unpadded(link: string, width: number, height: number): string {
  const sized = link.replace(/_\d+x\d+(\?.*)?$/, `_${width}x${height}`)
  return sized === link ? link : sized
}

/** Card thumbnail (≥ 960px: sharp on 2x/3x phones; next/image downsizes per device) and a large poster (≤ 1920px). */
function pickPictures(video: RawVideo): { thumbnail: string | null; poster: string | null } {
  const sizes = pictureSizes(video.pictures)
  if (sizes.length === 0) return { thumbnail: null, poster: null }
  const largest = sizes[sizes.length - 1]
  const thumbnail = (sizes.find((s) => s.width >= 960) ?? largest).link
  const poster = (sizes.find((s) => s.width >= 1920) ?? largest).link
  const w = video.width ?? 0
  const h = video.height ?? 0
  if (w > 0 && h > w) {
    const ratio = h / w
    return {
      thumbnail: unpadded(thumbnail, 720, Math.round(720 * ratio)),
      poster: unpadded(poster, 1080, Math.round(1080 * ratio)),
    }
  }
  return { thumbnail, poster }
}

/**
 * A video is listed only once Vimeo can play it. While it is uploading or
 * transcoding (or if that failed) it has no real thumbnail and the player
 * would show an error, so it stays out of the library until it is ready —
 * it then appears by itself on the next cache refresh.
 */
function isReady(video: RawVideo): boolean {
  if (video.status === undefined && video.is_playable === undefined) return true
  return video.status === 'available' || video.is_playable === true
}

function toLesson(video: RawVideo): Lesson | null {
  const id = video.uri ? vimeoIdFromUri(video.uri) : ''
  if (!/^\d+$/.test(id) || !isReady(video)) return null
  return {
    id,
    title: video.name?.trim() || 'שיעור',
    description: video.description?.trim() ?? '',
    duration: typeof video.duration === 'number' ? video.duration : 0,
    createdAt: video.created_time ?? '',
    ...pickPictures(video),
    width: video.width ?? 0,
    height: video.height ?? 0,
  }
}

/** Every folder in the account (flat; use `ancestors` to rebuild the tree). Throws on failure. */
export async function listVimeoProjects(revalidate: number): Promise<VimeoProject[]> {
  const raw = await vimeoList<RawProject>(`/me/projects?per_page=${PAGE_SIZE}&fields=${PROJECT_FIELDS}`, revalidate)
  return raw
    .filter((p): p is RawProject & { uri: string; name: string } => Boolean(p.uri && p.name))
    .map((p) => ({
      uri: p.uri,
      name: p.name,
      created_time: p.created_time ?? '',
      modified_time: p.modified_time ?? '',
      videoCount: p.metadata?.connections?.videos?.total ?? 0,
      ancestors: (p.metadata?.connections?.ancestor_path ?? []).map((a) => a.name ?? '').filter(Boolean),
    }))
}

/** Videos directly inside one folder, newest first. Throws on failure. */
export async function listVimeoFolderLessons(projectUri: string, revalidate: number): Promise<Lesson[]> {
  if (!/^\/users\/\d+\/projects\/\d+$|^\/me\/projects\/\d+$/.test(projectUri)) {
    throw new Error('Unexpected Vimeo project uri')
  }
  const raw = await vimeoList<RawVideo>(
    `${projectUri}/videos?per_page=${PAGE_SIZE}&sort=date&direction=desc&fields=${VIDEO_FIELDS}`,
    revalidate,
  )
  return raw.map(toLesson).filter((l): l is Lesson => l !== null)
}

/**
 * Videos that sit outside every folder, newest first. Vimeo has no "root" listing,
 * so this reads the whole account once and keeps the ones without a parent folder. Throws on failure.
 */
export async function listVimeoLooseLessons(revalidate: number): Promise<Lesson[]> {
  const raw = await vimeoList<RawVideo>(
    `/me/videos?per_page=${PAGE_SIZE}&sort=date&direction=desc&fields=${VIDEO_FIELDS},parent_folder.uri`,
    revalidate,
  )
  return raw
    .filter((video) => !video.parent_folder?.uri)
    .map(toLesson)
    .filter((l): l is Lesson => l !== null)
}
