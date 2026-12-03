/**
 * ALL copy of the homepage (src/app/page.tsx) lives here, top to bottom in page order.
 *
 * `// TODO(noa): confirm` marks text that was written for the design and has
 * not been approved by Noa yet. Unmarked text comes from the previous site.
 *
 * The lesson categories in section 03 are NOT here: they are the real
 * top-level Vimeo folders (src/lib/folders.ts), with subtitles/images that are
 * edited in the admin (folder_settings).
 * Prices: src/config/site.ts.
 */
import { TRIAL_DAYS } from '@/lib/access'
import { PRICES } from '@/config/site'

const shekel = (n: number) => `⁦₪${n.toLocaleString('en-US')}⁩` // isolates the LTR number inside RTL text
const yearlySaving = PRICES.monthly * 12 - PRICES.yearly
const yearlySavingPct = Math.round((yearlySaving / (PRICES.monthly * 12)) * 100)

export const HERO = {
  metaStart: 'מורה לתנועה ונשימה',
  metaEnd: 'ספריית שיעורים אונליין',
  titleLines: ['נועה', 'גורלניק'],
  poem: ['תנועה היא שפה.', 'גופנו הוא בית מקדש —', 'מרחב בטוח לגלות, לחקור, להתעורר.'],
  photo: {
    src: '/img/noa_guralnik_main.jpg',
    alt: 'נועה גורלניק בתנוחת משולש עם מקל עץ, בסטודיו מואר באור טבעי',
    label: 'תמונת נועה — תנועה עם מקל',
    captionStart: 'Flystick',
    captionEnd: 'סטודיו, אור טבעי', // TODO(noa): confirm
  },
  guest: {
    primary: 'התחילי מסע',
    secondary: 'לספריית השיעורים',
  },
  member: {
    greeting: 'שלום',
    statusActive: 'המנוי שלך פעיל',
    statusDefault: 'ברוכה הבאה',
    primary: 'המשיכי לתרגל',
  },
}

/** The moving band under the hero. */
export const DISCIPLINES = [
  'Contrology',
  'פלייסטיק',
  'כוח',
  'גמישות',
  'ריקוד מודרני',
  'Movement',
  'נשימה',
  'תודעה',
]

export const ABOUT = {
  num: '01',
  label: 'קצת עלי',
  titleLines: ['נעים', 'להכיר'],
  lead: 'אמא לשניים, בת 34, חיה את עולם התנועה מגיל 4.',
  body: 'מ-2015 נכנסתי להדריך אינספור אנשים ולטפל ממקום של הקשבה, הנאה ולא מאבק — ליצור חיבור של הרמוניה, אהבה וריפוי. יציאה לחקירה וגילויים, לשחרר את האוטומט שאנחנו חיים בו.',
  // TODO(noa): confirm — the three figures are derived from the text above
  facts: [
    { label: 'בתנועה מגיל', value: '4' },
    { label: 'מדריכה משנת', value: '2015' },
    { label: 'דיסציפלינות', value: String(DISCIPLINES.length) },
  ],
  // Stills from Noa's own lessons until proper photography exists — sources in public/img/stills/README.md.
  // To swap: replace the file (same name) or change `src`; `position` is the CSS object-position.
  photos: {
    portrait: {
      label: 'תמונת נועה — דיוקן',
      src: '/img/stills/about-portrait.jpg',
      alt: 'נועה גורלניק יושבת על הרצפה בבית ומחייכת למצלמה',
      position: '50% 40%',
    },
    detail: {
      label: 'פרט — ידיים על המקל',
      src: '/img/stills/about-detail.jpg',
      alt: 'נועה יושבת על הספה בבית, באמצע תרגול מתיחות',
      position: '50% 50%',
    },
  },
}

export const METHOD = {
  num: '02',
  label: 'השיטה',
  titleLines: ['תנועה ממקום', 'של הקשבה,', 'לא של מאבק.'],
  // TODO(noa): confirm
  body: 'חמישה עקרונות שחוזרים בכל שיעור. לא עוד אימון שצריך לשרוד, אלא שיטה שמלמדת את הגוף לנוע טוב יותר, לנשום עמוק יותר ולהרגיש בבית.',
  photo: {
    label: 'נועה מדגימה — עבודה עם מקל',
    src: '/img/stills/method-release.jpg',
    alt: 'נועה בתנוחת איזון על מזרן בסטודיו, יד ורגל מושטות',
    position: '50% 50%',
  },
  // TODO(noa): confirm — names and descriptions of all five pillars
  pillars: [
    {
      name: 'נשימה',
      latin: 'Breath',
      text: 'הכול מתחיל בשאיפה. נשימה מודעת מרגיעה את מערכת העצבים, מרחיבה את בית החזה ומובילה כל תנועה מבפנים.',
    },
    {
      name: 'מרכז',
      latin: 'Contrology',
      text: 'שיטת הפילאטיס המקורית: שליטה, דיוק וזרימה. מרכז גוף חזק ויציב, שממנו נולדת כל תנועה.',
    },
    {
      name: 'המקל',
      latin: 'Flystick',
      text: 'מקל עץ פשוט שהופך למורה: מאריך את הקווים, פותח את הכתפיים ומלמד את הגוף יציבה מחדש.',
    },
    {
      name: 'כוח וגמישות',
      latin: 'Strength & Flexibility',
      text: 'לא זה או זה. שרירים ארוכים וחזקים, מפרקים חופשיים וטווח תנועה שגדל משיעור לשיעור.',
    },
    {
      name: 'תנועה ותודעה',
      latin: 'Movement & Awareness',
      text: 'ריקוד מודרני ותנועה חופשית כדרך להקשיב. לשחרר את האוטומט, ולהיות נוכחת בגוף.',
    },
  ],
}

export const LIBRARY = {
  num: '03',
  label: 'ספריית השיעורים',
  title: 'בחרי מה הגוף מבקש היום', // TODO(noa): confirm
  allLink: 'לכל השיעורים',
  /** Hint next to the folder that is on stage: a second click enters it */
  enter: 'לכניסה',
  /** "9 שיעורים" / "שיעור אחד" */
  lessons: (n: number) => (n === 1 ? 'שיעור אחד' : `${n} שיעורים`),
  /** Label on the designed placeholder until a folder gets a real image in the admin */
  photoLabel: (folderName: string) => `תמונת קטגוריה — ${folderName}`,
  /** Shown when the folder list cannot be loaded (Vimeo unreachable) */
  fallback: {
    title: 'הספרייה מתעדכנת ברגעים אלה', // TODO(noa): confirm
    text: 'רשימת הנושאים לא נטענה כרגע. כל השיעורים מחכים לך בספרייה.', // TODO(noa): confirm
    cta: 'לספריית השיעורים',
  },
}

export const HOW = {
  num: '04',
  label: 'איך זה עובד',
  titleLines: ['שלושה צעדים', 'אל המזרן'], // TODO(noa): confirm
  // TODO(noa): confirm — all three steps
  steps: [
    {
      title: 'נרשמות',
      text: 'פותחות חשבון בדקה ובוחרות מנוי חודשי או שנתי. בלי התחייבות, ביטול בכל עת.',
    },
    {
      title: 'בוחרות שיעור',
      text: 'ספרייה מסודרת לפי נושאים. בוחרות לפי מה שהגוף מבקש היום.',
    },
    {
      title: 'מתרגלות בכל מקום',
      text: 'בסלון, במרפסת או בחופשה. במחשב, בטאבלט או בנייד. מזרן, מקל, ואת.',
    },
  ],
  /** Screens of the laptop and phone frames — lesson stills for now; replace with real screenshots later. */
  screens: {
    desk: {
      label: 'צילום מסך — ספריית השיעורים במחשב',
      src: '/img/stills/how-laptop.jpg',
      alt: 'מתוך שיעור: נועה יושבת על שרפרף בסטודיו ומדגימה תרגיל ישיבה',
      position: '50% 40%',
    },
    phone: {
      label: 'צילום מסך — ספריית השיעורים בנייד',
      src: '/img/stills/how-phone.jpg',
      alt: 'נועה עומדת בסלון עם מקל עץ, בשיעור פלייסטיק מהבית',
      position: '50% 50%',
    },
  },
}

export const QUOTE = {
  lines: [
    'מזמינה אתכם להתאהב בעצמכם מחדש —',
    'מרחב בטוח להיות בנוכחות,',
    'ולגלות תוך המסע המטורף',
    'התעוררות חדשה.',
  ],
  name: 'נועה גורלניק',
  role: 'מורה לתנועה ונשימה',
  avatar: '/img/noa_about.jpg',
  photo: {
    label: 'תמונת אווירה — תנועה באור חלון',
    src: '/img/stills/quote-portrait.jpg',
    alt: 'נועה יושבת על מזרן בסלון מואר, מחייכת אל המצלמה',
    position: '50% 25%',
  },
}

export const PRICING = {
  num: '05',
  label: 'מנויים',
  titleLines: ['בחרי את', 'המנוי שלך'],
  lead: `מתחילים ב־${TRIAL_DAYS} ימי ניסיון חינם, בלי פרטי תשלום. אחר כך — גישה בלתי מוגבלת לכל השיעורים, וביטול בכל עת.`,
  plans: [
    {
      id: 'monthly',
      label: 'מנוי חודשי',
      price: String(PRICES.monthly),
      per: 'לחודש · מתחדש אוטומטית · ביטול בכל עת',
      features: ['גישה לכל השיעורים', 'שיעורים חדשים כל שבוע', 'ביטול בכל עת'],
      cta: 'הצטרפי עכשיו',
      badge: null as string | null,
      featured: false,
    },
    {
      id: 'yearly',
      label: 'מנוי שנתי',
      price: String(PRICES.yearly),
      per: `לשנה · במקום ${shekel(PRICES.monthly * 12)}`,
      features: [
        'כל יתרונות המנוי החודשי',
        `חסכון של ${shekel(yearlySaving)} בשנה`,
        'תשלום אחד, שנה שלמה של תרגול',
        'בלי חידוש אוטומטי',
      ],
      cta: 'הצטרפי ושמרי',
      badge: `חסכון ${yearlySavingPct}%` as string | null,
      featured: true,
    },
  ],
}

export const FAQ = {
  num: '06',
  label: 'שאלות ותשובות',
  titleLines: ['לפני', 'שמתחילות'], // TODO(noa): confirm
  // TODO(noa): confirm — every question and answer below
  items: [
    {
      q: 'האם השיעורים מתאימים למתחילות?',
      a: 'כן. השיעורים בנויים בהדרגה, עם הסברים ברורים והתאמות לכל רמה. מתחילים מאיפה שהגוף נמצא היום.',
    },
    {
      q: 'איזה ציוד צריך?',
      a: 'מזרן ומקום שקט. לשיעורי הפלייסטיק צריך מקל עץ, ובהתחלה גם מקל מטאטא יעשה את העבודה.',
    },
    {
      q: 'כמה זמן אורך שיעור?',
      a: 'יש שיעורים קצרים לבוקר עמוס ושיעורים ארוכים ומעמיקים. את בוחרת לפי הזמן שיש לך.',
    },
    {
      q: 'איפה אפשר לצפות?',
      a: 'בכל מכשיר עם דפדפן: מחשב, טאבלט או נייד.',
    },
    {
      q: 'אפשר לבטל את המנוי?',
      a: 'בכל רגע, מתוך האזור האישי. הגישה נשארת פעילה עד סוף תקופת החיוב.',
    },
  ],
}

/** The physical studio: a pointer to the booking page only (see STUDIO in config/site.ts). */
export const STUDIO_SECTION = {
  label: 'גם פנים אל פנים',
  title: 'שיעורים בסטודיו, בראשון לציון',
  body: 'חוץ מהשיעורים המוקלטים כאן באתר, אני מלמדת גם בסטודיו שלי. את לוח השיעורים וההרשמה תמצאי בעמוד הסטודיו.',
  cta: 'ללוח השיעורים ולהרשמה',
  note: 'ההרשמה והתשלום לשיעורים בסטודיו נעשים בעמוד הסטודיו, בנפרד מהמנוי לאתר.',
}

export const CONTACT_SECTION = {
  num: '07',
  label: 'צרי קשר',
  titleLines: ['בואי', 'נדבר'],
  lead: 'שאלות? רוצה להתחיל? אני כאן.',
  fields: {
    name: 'שם מלא',
    email: 'כתובת מייל',
    message: 'ההודעה שלך',
  },
  submit: 'שלחי הודעה',
  sending: 'שולחת…',
  success: 'ההודעה נשלחה. אחזור אלייך בקרוב.',
  error: 'שגיאה בשליחה, נסי שוב',
}

export const FINAL = {
  label: 'המזרן מחכה', // TODO(noa): confirm
  titleLines: ['להתאהב', 'בעצמך מחדש'],
  guestCta: 'התחילי מסע',
  trialNote: `${TRIAL_DAYS} ימי ניסיון חינם · בלי פרטי תשלום`,
  memberCta: 'המשיכי לתרגל',
  note: {
    month: shekel(PRICES.monthly),
    year: shekel(PRICES.yearly),
  },
}
