// Content for direction B. Real copy comes from the current homepage;
// everything marked SAMPLE is placeholder data to be replaced by the client.

export type Tone = 'sand' | 'clay' | 'sage' | 'gold' | 'dusk'

export const NAV_LINKS = [
  { href: '#library', label: 'שיעורים' },
  { href: '#method', label: 'השיטה' },
  { href: '#pricing', label: 'מנויים' },
  { href: '/login', label: 'כניסה' },
] as const

// Real line from the current "about" block.
export const DISCIPLINES = [
  'Contrology',
  'Flystick',
  'כוח',
  'גמישות',
  'ריקוד מודרני',
  'Movement',
  'נשימה',
  'תודעה',
] as const

export type PillarIcon = 'breath' | 'core' | 'stick' | 'flow'

// SAMPLE copy — the four pillars are derived from Noa's disciplines.
export const PILLARS: { icon: PillarIcon; title: string; latin: string; text: string }[] = [
  {
    icon: 'breath',
    title: 'נשימה',
    latin: 'Breath',
    text: 'הכול מתחיל בשאיפה. נשימה מודעת מרגיעה את מערכת העצבים ופותחת מקום לתנועה.',
  },
  {
    icon: 'core',
    title: 'מרכז',
    latin: 'Contrology',
    text: 'עבודת פילאטיס מדויקת מתוך המרכז — כוח שקט שמחזיק את הגוף כולו.',
  },
  {
    icon: 'stick',
    title: 'מקל',
    latin: 'Flystick',
    text: 'מקל העץ מאריך את הקווים, פותח את הכתפיים ומלמד את הגוף לנוע כיחידה אחת.',
  },
  {
    icon: 'flow',
    title: 'זרימה',
    latin: 'Movement',
    text: 'גמישות, משחק ותנועה חופשית — לשחרר את האוטומט ולגלות טווחים חדשים.',
  },
]

export type CategoryLayout = 'feature' | 'wide' | 'tile'

export interface Category {
  area: 'a' | 'b' | 'c' | 'd' | 'e' | 'f'
  layout: CategoryLayout
  title: string
  text: string
  /** SAMPLE lesson count */
  count: number
  tone: Tone
  /** Hebrew description of the photo that will go here */
  image: string
  ratio: `${number}/${number}`
  chips?: string[]
  /** true = real Vimeo folder, false = invented sample category */
  real: boolean
}

// The first two are real Vimeo folders (names + subfolders as given).
// The rest are SAMPLE sibling categories; all lesson counts are SAMPLE.
export const CATEGORIES: Category[] = [
  {
    area: 'a',
    layout: 'feature',
    title: 'נשימה',
    text: 'תרגילי נשימה לשחרור ורוגע',
    count: 14,
    tone: 'clay',
    image: 'קטגוריית נשימה — תקריב ידיים על הצלעות',
    ratio: '4/5',
    real: true,
  },
  {
    area: 'b',
    layout: 'wide',
    title: 'עשו את זה בבית !',
    text: 'תרגול ביתי בלי ציוד מיוחד — קיר, מזרן ומקל.',
    count: 22,
    tone: 'sand',
    image: 'תרגול בסלון — אור טבעי',
    ratio: '4/3',
    chips: ['חיזוק זרועות וקיר', 'פלייסטיק בבית'],
    real: true,
  },
  {
    area: 'c',
    layout: 'tile',
    title: 'פלייסטיק',
    text: 'אורך, פתיחה וזרימה עם מקל העץ.',
    count: 18,
    tone: 'gold',
    image: '',
    ratio: '1/1',
    real: false,
  },
  {
    area: 'd',
    layout: 'tile',
    title: 'כוח',
    text: 'חיזוק עמוק מהמרכז החוצה.',
    count: 16,
    tone: 'dusk',
    image: '',
    ratio: '1/1',
    real: false,
  },
  {
    area: 'e',
    layout: 'wide',
    title: 'גמישות',
    text: 'מתיחות ארוכות ושחרור עדין של המפרקים.',
    count: 12,
    tone: 'sage',
    image: 'מתיחה על המזרן — צילום רחב',
    ratio: '4/3',
    real: false,
  },
  {
    area: 'f',
    layout: 'wide',
    title: 'תנועה חופשית',
    text: 'ריקוד, משחק וחקירה — בלי נכון ולא נכון.',
    count: 9,
    tone: 'clay',
    image: 'נועה בתנועה — פריים מטושטש קלות',
    ratio: '4/3',
    real: false,
  },
]

export const STEPS = [
  {
    title: 'נרשמות',
    text: 'פותחות חשבון בדקה ובוחרות מנוי חודשי או שנתי.',
  },
  {
    title: 'בוחרות שיעור',
    text: 'לפי קטגוריה או לפי מה שהגוף מבקש היום — נשימה קצרה או שיעור מלא.',
  },
  {
    title: 'מתרגלות בכל מקום',
    text: 'בסלון, במרפסת או בחופשה. בטלפון, בטאבלט או במחשב.',
  },
] as const

// Real pricing from the current homepage.
export const PLANS = {
  monthly: {
    name: 'מנוי חודשי',
    price: '99',
    note: 'לחודש · ביטול בכל עת',
    features: ['גישה לכל השיעורים', 'סרטונים חדשים כל שבוע', 'ביטול בכל עת'],
    cta: 'הצטרפי עכשיו',
  },
  yearly: {
    name: 'מנוי שנתי',
    price: '990',
    was: '₪1,188',
    badge: 'חסכון 17%',
    note: 'לשנה · יוצא ₪82.5 לחודש',
    features: ['כל יתרונות המנוי החודשי', 'חסכון של ₪198 בשנה', 'תשלום אחד, שנה שלמה של תרגול'],
    cta: 'הצטרפי ושמרי',
  },
} as const

// SAMPLE copy — to be confirmed with Noa.
export const FAQ = [
  {
    q: 'צריך ניסיון קודם?',
    a: 'ממש לא. בכל שיעור יש הנחיה ברורה והתאמות, כך שאפשר להתחיל מכל נקודה ולהתקדם בקצב שלך.',
  },
  {
    q: 'איזה ציוד צריך?',
    a: 'מזרן ומקום שקט. לשיעורי הפלייסטיק צריך מקל עץ — בהתחלה גם מקל מטאטא יעשה את העבודה.',
  },
  {
    q: 'איפה אפשר לצפות בשיעורים?',
    a: 'בכל מכשיר עם דפדפן — טלפון, טאבלט או מחשב. נכנסות לחשבון, בוחרות שיעור ומתחילות.',
  },
  {
    q: 'אפשר לבטל את המנוי?',
    a: 'כן, בכל עת ובלי שאלות. הגישה נשארת פתוחה עד סוף התקופה ששולמה.',
  },
  {
    q: 'כל כמה זמן עולים שיעורים חדשים?',
    a: 'סרטונים חדשים עולים לספרייה כל שבוע, לצד כל השיעורים שכבר מחכים לך שם.',
  },
] as const
