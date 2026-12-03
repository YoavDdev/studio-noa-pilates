// Fallback copy and order for lesson folders.
//
// The source of truth is the admin-editable `folder_settings` table
// (/admin/folders → subtitle, sort_order, image_url). A folder that has no row
// (or an empty subtitle) there falls back to the values below, so the library
// and the homepage never show a bare folder. When every folder has its
// settings saved in the admin, this file can be deleted.

export interface FolderDefaults {
  /** One-line description shown under the folder name */
  subtitle: string
  /** Lower comes first. Folders without an entry sort at 50. */
  order: number
}

export const DEFAULT_FOLDER_ORDER = 50

const FOLDER_DEFAULTS: Record<string, FolderDefaults> = {
  // Top-level folders
  'נשימה': { subtitle: 'תרגילי נשימה לשחרור ורגיעה', order: 1 },
  'עשו את זה בבית !': { subtitle: 'תרגילים קלים לביצוע בבית', order: 2 },
  'פיטנס': { subtitle: 'שיעורי פיטנס אנרגטיים', order: 3 },
  'פלייסטיק שעורים קצרים': { subtitle: 'שיעורים קצרים עם מקל פלייסטיק', order: 4 },
  'פיתולים ונהנים': { subtitle: 'פיתולים לשחרור הגב', order: DEFAULT_FOLDER_ORDER },
  'סדנאות': { subtitle: 'סדנאות מיוחדות ותכנים לימודיים', order: 999 },
  'שיעור מלא מתוך הסטודיו': { subtitle: 'שיעורים מלאים מהסטודיו', order: 999 },

  // Subfolders
  'פלייסטיק': { subtitle: 'תרגילים עם מקל פלייסטיק', order: 999 },
  'פלייסטיק בבית': { subtitle: 'תרגילי פלייסטיק לביצוע בבית', order: 999 },
  'קובייה': { subtitle: 'תרגילים עם קוביה', order: 999 },
  'קיר ומתיחת זרועות': { subtitle: 'תרגילי קיר למתיחת זרועות', order: 999 },
  'שחרור גב על הספה': { subtitle: 'תרגילים לשחרור גב בעזרת הספה', order: 999 },
  'תרגול כפות רגליים': { subtitle: 'תרגילים לחיזוק כפות הרגליים', order: 999 },
  'תרגול עם גליל': { subtitle: 'תרגילים עם גליל פילאטיס', order: 999 },
  'תרגול רצפה בבית': { subtitle: 'תרגילי רצפה לביצוע בבית', order: 999 },
  'גומיה והתנגדויות': { subtitle: 'תרגילים עם גומיה והתנגדויות', order: 999 },
  'חיזוק זרועות וקיר': { subtitle: 'חיזוק זרועות בעזרת הקיר', order: 999 },
  'חישוק': { subtitle: 'תרגילים עם חישוק', order: 999 },
  'משקולות': { subtitle: 'תרגילים עם משקולות', order: 999 },
  'שיעורי כסא': { subtitle: 'שיעורים עם כיסא', order: 999 },
  'כדור קטן': { subtitle: 'תרגילים עם כדור קטן', order: 999 },
  'אתן והקרקע': { subtitle: 'שיעורי רצפה, בלי אביזרים', order: 999 },
}

export function getFolderDefaults(folderName: string): FolderDefaults {
  return FOLDER_DEFAULTS[folderName] ?? { subtitle: '', order: DEFAULT_FOLDER_ORDER }
}
