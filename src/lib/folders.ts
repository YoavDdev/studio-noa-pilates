// SERVER ONLY (reads VIMEO_ACCESS_TOKEN) — never import from a client component.
//
// The lesson library as the site sees it: Vimeo folders (src/lib/vimeo.ts)
// merged with the admin-editable `folder_settings` table in Supabase and the
// fallback copy in src/config/folder-metadata.ts.
//
//   getTopLevelFolders()  folders only — homepage, GET /api/folders
//   getLibrary()          folders + every lesson — /videos pages, /api/progress
//
// Upstream responses are cached for FOLDERS_REVALIDATE_SECONDS. Supabase is
// optional here: if it is slow, down or the table is missing, folders are
// still returned with Vimeo data and the fallback copy.
import { cache } from 'react'
import { revalidateTag } from 'next/cache'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { getFolderDefaults } from '@/config/folder-metadata'
import { resolveFolderCover, type FolderCover } from '@/lib/folder-covers'
import { resolveFolderPreview, type FolderPreview, type PreviewSetting } from '@/lib/folder-preview'
import {
  VIMEO_CACHE_TAG,
  VimeoConfigError,
  listVimeoFolderLessons,
  listVimeoLooseLessons,
  listVimeoProjects,
  type Lesson,
  type VimeoProject,
} from '@/lib/vimeo'

const SETTINGS_TIMEOUT_MS = 2000
/** Vimeo's root folder — never shown, and not a real parent. */
const ROOT_FOLDER = 'My library'

/**
 * Lessons that sit outside every Vimeo folder are still part of the library: they are listed
 * under this name (library row, its own page, search). It is not a Vimeo folder, so it has no
 * admin settings and no card on the homepage.
 */
export const LOOSE_FOLDER_NAME = 'שיעורים נוספים'
const LOOSE_FOLDER_SUBTITLE = 'שיעורים שעוד לא שויכו לתיקייה'

export const FOLDERS_REVALIDATE_SECONDS = 300

export interface TopLevelFolder {
  uri: string
  name: string
  created_time: string
  modified_time: string
  /** Videos directly in this folder */
  videoCount: number
  isTopLevel: boolean
  ancestors: string[]
  subfolderCount: number
  subfolderNames: string[]
  /** Videos in this folder + its subfolders */
  totalVideoCount: number
  subtitle: string
  sortOrder: number
  image_url: string | null
  /** false when the admin hid the folder (folder_settings.is_visible) — hidden folders never reach the library */
  isVisible: boolean
  /** Homepage preview as saved in the admin (folder_settings.preview_*) */
  previewSetting: PreviewSetting
  /** @deprecated use `subtitle`. Kept for callers that read the built-in fallback copy. */
  metadata: { description: string }
}

export interface Subfolder {
  uri: string
  name: string
  videoCount: number
  subtitle: string
  isVisible: boolean
}

/** A lesson placed in the library. */
export interface LibraryLesson extends Lesson {
  /**
   * The title to show. Usually Vimeo's; when that looks like a raw file name
   * ("FullSizeRender", "IMG_1234.MOV") it is replaced by "<folder> · שיעור N".
   */
  title: string
  /** The title exactly as it is in Vimeo */
  vimeoTitle: string
  /** true when `title` is the generated fallback (the Vimeo title needs renaming) */
  titleIsFallback: boolean
  /** Name of the top-level folder the lesson is listed under */
  folderName: string
  /** Name of the subfolder it sits in, or null when it is directly in the top-level folder */
  category: string | null
  /** /videos/<folder>/<id> */
  href: string
}

export interface LibraryFolder extends TopLevelFolder {
  /** /videos/<folder> */
  href: string
  subfolders: Subfolder[]
  /** Lessons of the folder and its subfolders, newest first */
  lessons: LibraryLesson[]
  /** Admin image, else a curated still, else the newest lesson's thumbnail, else null (see folder-covers.ts) */
  cover: FolderCover | null
  /** The short silent clip the homepage plays inside the picture, or null (see folder-preview.ts) */
  preview: FolderPreview | null
  /** true for the generated "lessons outside every folder" entry (see LOOSE_FOLDER_NAME) */
  isLoose?: boolean
}

export interface Library {
  folders: LibraryFolder[]
  /** true when some folder's lessons could not be loaded (the rest is still shown) */
  partial: boolean
}

type FolderSetting = {
  subtitle: string | null
  sort_order: number | null
  image_url?: string | null
  is_visible?: boolean | null
  preview_video_id?: string | null
  preview_start?: number | null
  preview_enabled?: boolean | null
}
type FolderSettingRow = FolderSetting & { folder_name: string }

/** Minimal shape of a Supabase client — lets the API route pass its cookie-bound client. */
type SettingsClient = {
  from: (table: string) => {
    select: (columns: string) => {
      abortSignal: (signal: AbortSignal) => PromiseLike<{ data: unknown; error: unknown }>
    }
  }
}

type LoadOptions = {
  /** seconds to cache upstream responses; 0 = always fresh */
  revalidate?: number
  /** Supabase client for folder_settings (defaults to an anonymous, cookie-less one) */
  settingsClient?: unknown
  /**
   * Also return folders the admin hid (`isVisible: false`). Default true, so
   * admin screens see everything; site-facing callers pass false.
   */
  includeHidden?: boolean
}

type FolderTree = { folder: TopLevelFolder; subfolders: Subfolder[] }[]

/** Vimeo is not configured (no access token). */
export class FoldersConfigError extends VimeoConfigError {}

export function folderHref(folderName: string): string {
  return `/videos/${encodeURIComponent(folderName)}`
}

export function lessonHref(folderName: string, vimeoId: string): string {
  return `${folderHref(folderName)}/${encodeURIComponent(vimeoId)}`
}

function logFailure(what: string, error: unknown) {
  console.error(`[folders] ${what}:`, error instanceof Error ? error.message : error)
}

function anonSettingsClient(revalidate: number): SettingsClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key) return null
  return createSupabaseClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      // Let Next cache the settings read alongside the Vimeo response.
      fetch: (input, init) =>
        fetch(input, {
          ...init,
          ...(revalidate > 0 ? { next: { revalidate, tags: [VIMEO_CACHE_TAG] } } : { cache: 'no-store' as const }),
        }),
    },
  }) as unknown as SettingsClient
}

const SETTINGS_COLUMNS = 'folder_name, subtitle, sort_order, image_url'
const PREVIEW_COLUMNS = 'preview_video_id, preview_start, preview_enabled'

async function selectSettings(client: SettingsClient, columns: string): Promise<FolderSettingRow[] | null> {
  const query = client.from('folder_settings').select(columns).abortSignal(AbortSignal.timeout(SETTINGS_TIMEOUT_MS))
  // Belt and braces: also race a timer, in case the request ignores the signal.
  const result = await Promise.race([
    Promise.resolve(query),
    new Promise<{ data: null; error: string }>((resolve) =>
      setTimeout(() => resolve({ data: null, error: 'timeout' }), SETTINGS_TIMEOUT_MS + 250),
    ),
  ])
  return result.error || !Array.isArray(result.data) ? null : (result.data as FolderSettingRow[])
}

/** Reads folder_settings. Never throws and never waits longer than ~2 × SETTINGS_TIMEOUT_MS. */
async function loadFolderSettings(client: SettingsClient | null): Promise<Record<string, FolderSetting>> {
  const settings: Record<string, FolderSetting> = {}
  if (!client) return settings
  try {
    const rows =
      (await selectSettings(client, `${SETTINGS_COLUMNS}, is_visible, ${PREVIEW_COLUMNS}`)) ??
      // A database without the preview_* columns yet: previews are automatic.
      (await selectSettings(client, `${SETTINGS_COLUMNS}, is_visible`)) ??
      // A database without the is_visible column yet: everything is visible.
      (await selectSettings(client, SETTINGS_COLUMNS))
    if (!rows) {
      console.warn('[folders] folder_settings unavailable — using Vimeo data and defaults only')
      return settings
    }
    for (const { folder_name, ...setting } of rows) settings[folder_name] = setting
  } catch {
    console.warn('[folders] folder_settings unavailable — using Vimeo data and defaults only')
  }
  return settings
}

/** The top-level folder a project belongs to (its outermost real ancestor), or null if it is top-level itself. */
function topAncestor(project: VimeoProject): string | null {
  const real = project.ancestors.filter((name) => name !== ROOT_FOLDER)
  return real.length > 0 ? real[real.length - 1] : null
}

/** Top-level folders with their subfolders, sorted for display. Throws if Vimeo is unreachable. */
async function loadFolderTree({
  revalidate = FOLDERS_REVALIDATE_SECONDS,
  settingsClient,
  includeHidden = true,
}: LoadOptions): Promise<FolderTree> {
  const [projects, settings] = await Promise.all([
    listVimeoProjects(revalidate).catch((error) => {
      throw error instanceof VimeoConfigError ? new FoldersConfigError(error.message) : error
    }),
    loadFolderSettings((settingsClient as SettingsClient | undefined) ?? anonSettingsClient(revalidate)),
  ])

  const subtitleOf = (name: string) => settings[name]?.subtitle || getFolderDefaults(name).subtitle
  const isVisible = (name: string) => settings[name]?.is_visible !== false

  // All top-level folders, de-duplicated by name (the name is the URL), without the root itself.
  const seen = new Set<string>()
  const topLevel = projects.filter((p) => {
    if (p.name === ROOT_FOLDER || topAncestor(p) !== null || seen.has(p.name)) return false
    seen.add(p.name)
    return true
  })

  return topLevel
    .map((project) => {
      const children = projects.filter(
        (p) => p.name !== ROOT_FOLDER && topAncestor(p) === project.name && (includeHidden || isVisible(p.name)),
      )
      const setting = settings[project.name]
      const folder: TopLevelFolder = {
        uri: project.uri,
        name: project.name,
        created_time: project.created_time,
        modified_time: project.modified_time,
        videoCount: project.videoCount,
        isTopLevel: true,
        ancestors: project.ancestors,
        subfolderCount: children.length,
        subfolderNames: children.map((c) => c.name),
        totalVideoCount: project.videoCount + children.reduce((sum, c) => sum + c.videoCount, 0),
        subtitle: subtitleOf(project.name),
        sortOrder: setting?.sort_order ?? getFolderDefaults(project.name).order,
        image_url: setting?.image_url || null,
        isVisible: isVisible(project.name),
        previewSetting: {
          videoId: setting?.preview_video_id || null,
          start: typeof setting?.preview_start === 'number' ? setting.preview_start : null,
          enabled: setting?.preview_enabled !== false,
        },
        metadata: { description: getFolderDefaults(project.name).subtitle },
      }
      const subfolders: Subfolder[] = children.map((c) => ({
        uri: c.uri,
        name: c.name,
        videoCount: c.videoCount,
        subtitle: subtitleOf(c.name),
        isVisible: isVisible(c.name),
      }))
      return { folder, subfolders }
    })
    .filter(({ folder }) => includeHidden || folder.isVisible)
    .sort(
      (a, b) =>
        a.folder.sortOrder - b.folder.sortOrder ||
        getFolderDefaults(a.folder.name).order - getFolderDefaults(b.folder.name).order ||
        a.folder.name.localeCompare(b.folder.name, 'he'),
    )
}

/**
 * Top-level folders, sorted for display.
 * Throws if Vimeo is unreachable or not configured — callers decide how to degrade
 * (see getTopLevelFoldersSafe for pages).
 */
export async function getTopLevelFolders(options: LoadOptions = {}): Promise<TopLevelFolder[]> {
  const tree = await loadFolderTree(options)
  return tree.map((entry) => entry.folder)
}

/** For pages: same data, but `null` instead of an exception so the page can show its fallback. */
export async function getTopLevelFoldersSafe(options?: LoadOptions): Promise<TopLevelFolder[] | null> {
  try {
    return await getTopLevelFolders(options)
  } catch (error) {
    logFailure('could not load folders', error)
    return null
  }
}

const FILENAME_TITLE = new RegExp(
  [
    '^fullsizerender',
    '^(img|mov|vid|mvi|dsc|dscn|pxl|gopr|trim|clip|video|movie|untitled|rpreplay|whatsapp video|screen recording)[ _-]?[\\d(]',
    '^(video|movie|untitled|final|export|render)$',
    '\\.(mp4|mov|m4v|avi|mkv|webm)$',
    '^[\\d _.()-]+$',
    '^copy of ',
  ].join('|'),
  'i',
)

/** "FullSizeRender", "IMG_4821", "VID 2025-12-10.mov", "20251210_101500" — a file name, not a lesson name. */
export function looksLikeFilename(title: string): boolean {
  return FILENAME_TITLE.test(title.trim())
}

const byNewest = (a: Lesson, b: Lesson) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0)

async function loadLibrary(options: LoadOptions): Promise<Library> {
  const revalidate = options.revalidate ?? FOLDERS_REVALIDATE_SECONDS
  // Hidden folders (and their lessons) are not part of the member library.
  const tree = await loadFolderTree({ ...options, includeHidden: false })
  let partial = false

  const lessonsOf = async (uri: string, label: string): Promise<Lesson[]> => {
    try {
      return await listVimeoFolderLessons(uri, revalidate)
    } catch (error) {
      partial = true
      logFailure(`could not load lessons of "${label}"`, error)
      return []
    }
  }

  const folders = await Promise.all(
    tree.map(async ({ folder, subfolders }): Promise<LibraryFolder> => {
      const [direct, ...nested] = await Promise.all([
        lessonsOf(folder.uri, folder.name),
        ...subfolders.map((sub) => lessonsOf(sub.uri, sub.name)),
      ])
      const seen = new Set<string>()
      const lessons: LibraryLesson[] = []
      const add = (items: Lesson[], category: string | null) => {
        // Ordinal inside its own (sub)folder, oldest = 1 — only used for the fallback title.
        const oldestFirst = [...items].sort(byNewest).reverse()
        for (const lesson of items) {
          if (seen.has(lesson.id)) continue
          seen.add(lesson.id)
          const fallback = looksLikeFilename(lesson.title)
          lessons.push({
            ...lesson,
            title: fallback ? `${category ?? folder.name} · שיעור ${oldestFirst.indexOf(lesson) + 1}` : lesson.title,
            vimeoTitle: lesson.title,
            titleIsFallback: fallback,
            folderName: folder.name,
            category,
            href: lessonHref(folder.name, lesson.id),
          })
        }
      }
      add(direct, null)
      nested.forEach((items, i) => add(items, subfolders[i].name))
      lessons.sort(byNewest)
      const preview = resolveFolderPreview(folder.previewSetting, lessons)
      return {
        ...folder,
        href: folderHref(folder.name),
        subfolders,
        lessons,
        // A lesson the admin picked for the preview also lends its still (after an uploaded image).
        cover: resolveFolderCover(folder.name, folder.image_url, lessons, preview?.picked ? preview : null),
        preview,
      }
    }),
  )

  const loose = await looseFolder(revalidate, folders)
  return { folders: loose ? [...folders, loose] : folders, partial }
}

/** The generated folder for lessons outside every Vimeo folder, or null when there are none. Never throws. */
async function looseFolder(revalidate: number, folders: LibraryFolder[]): Promise<LibraryFolder | null> {
  // A real folder with the same name wins: its lessons are already listed.
  if (folders.some((f) => f.name === LOOSE_FOLDER_NAME)) return null
  let items: Lesson[]
  try {
    items = await listVimeoLooseLessons(revalidate)
  } catch (error) {
    logFailure('could not load lessons outside folders', error)
    return null
  }
  const listed = new Set(folders.flatMap((f) => f.lessons.map((l) => l.id)))
  items = items.filter((l) => !listed.has(l.id))
  if (items.length === 0) return null

  const oldestFirst = [...items].sort(byNewest).reverse()
  const lessons: LibraryLesson[] = items
    .map((lesson) => {
      const fallback = looksLikeFilename(lesson.title)
      return {
        ...lesson,
        title: fallback ? `${LOOSE_FOLDER_NAME} · שיעור ${oldestFirst.indexOf(lesson) + 1}` : lesson.title,
        vimeoTitle: lesson.title,
        titleIsFallback: fallback,
        folderName: LOOSE_FOLDER_NAME,
        category: null,
        href: lessonHref(LOOSE_FOLDER_NAME, lesson.id),
      }
    })
    .sort(byNewest)

  return {
    uri: '',
    name: LOOSE_FOLDER_NAME,
    created_time: '',
    modified_time: '',
    videoCount: lessons.length,
    isTopLevel: true,
    ancestors: [],
    subfolderCount: 0,
    subfolderNames: [],
    totalVideoCount: lessons.length,
    subtitle: LOOSE_FOLDER_SUBTITLE,
    sortOrder: Number.MAX_SAFE_INTEGER,
    image_url: null,
    isVisible: true,
    previewSetting: { videoId: null, start: null, enabled: false },
    metadata: { description: LOOSE_FOLDER_SUBTITLE },
    href: folderHref(LOOSE_FOLDER_NAME),
    subfolders: [],
    lessons,
    cover: resolveFolderCover(LOOSE_FOLDER_NAME, null, lessons, null),
    preview: null,
    isLoose: true,
  }
}

/**
 * The whole library: top-level folders, their subfolders and all lessons.
 * `null` when Vimeo is unreachable or not configured — pages show their error state.
 * De-duplicated per request (React cache) and cached across requests (Next data cache).
 */
export const getLibrary = cache(async (): Promise<Library | null> => {
  try {
    return await loadLibrary({})
  } catch (error) {
    logFailure('could not load the library', error)
    return null
  }
})

/**
 * Drop every cached Vimeo response, so the next request re-reads folders and
 * lessons from Vimeo. Without it the library refreshes by itself every
 * FOLDERS_REVALIDATE_SECONDS. SERVER ONLY, and it does no auth of its own:
 * call it from a server action or route handler that has already checked the
 * caller is an admin (POST /api/folders/refresh does exactly that).
 */
export function refreshLibrary(): void {
  // { expire: 0 } = expire now: the very next read goes to Vimeo instead of serving the stale copy once more.
  revalidateTag(VIMEO_CACHE_TAG, { expire: 0 })
}

/** A top-level folder by its name (as it appears in the URL, decoded). */
export function findFolder(library: Library, folderName: string): LibraryFolder | null {
  return library.folders.find((f) => f.name === folderName) ?? null
}

/** The top-level folder that contains a subfolder with this name. */
export function findParentOfSubfolder(library: Library, subfolderName: string): LibraryFolder | null {
  return library.folders.find((f) => f.subfolders.some((s) => s.name === subfolderName)) ?? null
}

/** A lesson anywhere in the library by its Vimeo id. */
export function findLesson(library: Library, vimeoId: string): LibraryLesson | null {
  for (const folder of library.folders) {
    const lesson = folder.lessons.find((l) => l.id === vimeoId)
    if (lesson) return lesson
  }
  return null
}

/** Every lesson once, newest first. */
export function allLessons(library: Library): LibraryLesson[] {
  const seen = new Set<string>()
  const lessons: LibraryLesson[] = []
  for (const folder of library.folders) {
    for (const lesson of folder.lessons) {
      if (seen.has(lesson.id)) continue
      seen.add(lesson.id)
      lessons.push(lesson)
    }
  }
  return lessons.sort(byNewest)
}

/** GET /api/folders/[folderName]: one folder (top-level or sub) with its direct subfolders. Throws on failure. */
export async function getFolderWithSubfolders(
  folderName: string,
  options: LoadOptions = {},
): Promise<{ folder: Subfolder; subfolders: Subfolder[] } | null> {
  const tree = await loadFolderTree(options)
  for (const { folder, subfolders } of tree) {
    if (folder.name === folderName) {
      return {
        folder: {
          uri: folder.uri,
          name: folder.name,
          videoCount: folder.videoCount,
          subtitle: folder.subtitle,
          isVisible: folder.isVisible,
        },
        subfolders,
      }
    }
    const sub = subfolders.find((s) => s.name === folderName)
    if (sub) return { folder: sub, subfolders: [] }
  }
  return null
}
