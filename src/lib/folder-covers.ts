// Cover image of a lesson folder when the admin has not uploaded one.
//
// Order of preference (see resolveFolderCover):
//   1. folder_settings.image_url — uploaded in /admin/folders. Always wins.
//   2. The still of the lesson picked for the homepage preview in /admin/folders.
//   3. A curated still from one of Noa's own lessons, keyed by the folder's
//      exact Vimeo name (the map below; files in public/img/stills/folders,
//      sources listed in public/img/stills/README.md).
//   4. The thumbnail of the folder's newest lesson.
//   5. null → the designed Placeholder.
//
// A folder that is renamed in Vimeo simply drops to (4) until its new name is
// added here or an image is uploaded in the admin.

export interface FolderCover {
  src: string
  /** CSS object-position that keeps the subject in frame in both wide and tall crops */
  position: string
  /** Where the image came from */
  source: 'admin' | 'preview' | 'curated' | 'lesson'
}

type Curated = { src: string; position: string }

const DIR = '/img/stills/folders'

export const CURATED_FOLDER_COVERS: Record<string, Curated> = {
  'נשימה': { src: `${DIR}/breath.jpg`, position: '56% 30%' },
  'עשו את זה בבית !': { src: `${DIR}/at-home.jpg`, position: '56% 35%' },
  'פיטנס': { src: `${DIR}/fitness.jpg`, position: '50% 60%' },
  'פיתולים ונהנים': { src: `${DIR}/twists.jpg`, position: '42% 70%' },
  'פלייסטיק שעורים קצרים': { src: `${DIR}/playstick-short.jpg`, position: '50% 40%' },
  'סדנאות': { src: `${DIR}/workshops.jpg`, position: '50% 22%' },
  'שיעור מלא מתוך הסטודיו': { src: `${DIR}/studio-classes.jpg`, position: '60% 75%' },
}

export function resolveFolderCover(
  folderName: string,
  adminImageUrl: string | null | undefined,
  /** The folder's lessons, newest first */
  lessons: { thumbnail: string | null; poster?: string | null; width?: number; height?: number }[] = [],
  /** The lesson the admin picked for the homepage preview (its still), if any */
  picked: { poster: string | null; aspect: number } | null = null,
): FolderCover | null {
  if (adminImageUrl) return { src: adminImageUrl, position: 'center', source: 'admin' }
  if (picked?.poster) return { src: picked.poster, position: picked.aspect < 1 ? '50% 28%' : 'center', source: 'preview' }
  const curated = CURATED_FOLDER_COVERS[folderName]
  if (curated) return { ...curated, source: 'curated' }
  const newest = lessons.find((l) => l.poster || l.thumbnail)
  if (newest) {
    const vertical = (newest.height ?? 0) > (newest.width ?? 0)
    return { src: (newest.poster || newest.thumbnail) as string, position: vertical ? '50% 28%' : 'center', source: 'lesson' }
  }
  return null
}
