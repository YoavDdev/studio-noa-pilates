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
  /** 16:9 thumbnail on i.vimeocdn.com, or null */
  thumbnail: string | null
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
  pictures?: { sizes?: { width?: number; link?: string }[] } | null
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
  'pictures.sizes.width',
  'pictures.sizes.link',
].join(',')

async function vimeoGet<T>(path: string, revalidate: number): Promise<T> {
  const token = process.env.VIMEO_ACCESS_TOKEN
  if (!token) throw new VimeoConfigError('Vimeo access token not configured')

  const response = await fetch(`${VIMEO_API_URL}${path}`, {
    headers: { Authorization: `bearer ${token}`, Accept: 'application/vnd.vimeo.*+json;version=3.4' },
    signal: AbortSignal.timeout(VIMEO_TIMEOUT_MS),
    ...(revalidate > 0 ? { next: { revalidate } } : { cache: 'no-store' as const }),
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

/** The smallest thumbnail that is still sharp on a card (≥ 640px wide). */
function pickThumbnail(pictures: RawVideo['pictures']): string | null {
  const sizes = (pictures?.sizes ?? []).filter((s): s is { width: number; link: string } => Boolean(s.link && s.width))
  if (sizes.length === 0) return null
  const sorted = [...sizes].sort((a, b) => a.width - b.width)
  return (sorted.find((s) => s.width >= 640) ?? sorted[sorted.length - 1]).link
}

function toLesson(video: RawVideo): Lesson | null {
  const id = video.uri ? vimeoIdFromUri(video.uri) : ''
  if (!/^\d+$/.test(id)) return null
  return {
    id,
    title: video.name?.trim() || 'שיעור',
    description: video.description?.trim() ?? '',
    duration: typeof video.duration === 'number' ? video.duration : 0,
    createdAt: video.created_time ?? '',
    thumbnail: pickThumbnail(video.pictures),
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
