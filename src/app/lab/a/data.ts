import type { PlaceholderTone } from './components/Placeholder'

export const NAV_LINKS = [
  { href: '#library', label: 'שיעורים' },
  { href: '#method', label: 'השיטה' },
  { href: '#pricing', label: 'מנויים' },
] as const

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

export const PILLARS = [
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
]

export type Category = {
  name: string
  description: string
  tags: string[]
  placeholder: string
  tone: PlaceholderTone
  /** true = a real Vimeo folder; false = sample data invented for the design */
  real: boolean
}

// First two are the real Vimeo folders. The rest are SAMPLE DATA for the design
// preview and should be replaced by the live folder list (see HomepageFolders).
export const CATEGORIES: Category[] = [
  {
    name: 'נשימה',
    description: 'תרגילי נשימה לשחרור ורוגע. כמה דקות שמחזירות אותך אל הגוף.',
    tags: ['שחרור', 'רוגע'],
    placeholder: 'שיעור נשימה — ישיבה, אור רך',
    tone: 'linen',
    real: true,
  },
  {
    name: 'עשו את זה בבית !',
    description: 'תרגול ביתי בלי ציוד מיוחד: קיר, מזרן, ומקל אם יש.',
    tags: ['חיזוק זרועות וקיר', 'פלייסטיק בבית'],
    placeholder: 'תרגול בבית — סלון, קיר',
    tone: 'sand',
    real: true,
  },
  {
    name: 'פלייסטיק',
    description: 'עבודה עם מקל עץ: יציבה, אורך ופתיחת כתפיים וחזה.',
    tags: ['יציבה', 'כתפיים', 'עמוד שדרה'],
    placeholder: 'פלייסטיק — תנועה עם מקל',
    tone: 'wood',
    real: false,
  },
  {
    name: 'כוח',
    description: 'חיזוק עמוק של מרכז הגוף, הרגליים והגב. בקצב שלך.',
    tags: ['מרכז', 'רגליים', 'גב'],
    placeholder: 'כוח — פלאנק על מזרן',
    tone: 'ink',
    real: false,
  },
  {
    name: 'גמישות',
    description: 'מתיחות ארוכות ופתיחת מפרקים, לטווח תנועה חופשי יותר.',
    tags: ['אגן', 'ירכיים', 'גב תחתון'],
    placeholder: 'גמישות — מתיחה ארוכה',
    tone: 'linen',
    real: false,
  },
  {
    name: 'תנועה חופשית',
    description: 'זרימה בהשראת ריקוד מודרני. לזוז, לחקור, לשחרר.',
    tags: ['זרימה', 'ריקוד', 'חקירה'],
    placeholder: 'תנועה חופשית — זרימה בחלל',
    tone: 'sand',
    real: false,
  },
]

export const STEPS = [
  {
    title: 'נרשמות',
    text: 'פותחות חשבון בדקה ובוחרות מנוי חודשי או שנתי. בלי התחייבות, ביטול בכל עת.',
  },
  {
    title: 'בוחרות שיעור',
    text: 'ספרייה מסודרת לפי נושאים: נשימה, פלייסטיק, כוח, גמישות. בוחרות לפי מה שהגוף מבקש היום.',
  },
  {
    title: 'מתרגלות בכל מקום',
    text: 'בסלון, במרפסת או בחופשה. במחשב, בטאבלט או בנייד. מזרן, מקל, ואת.',
  },
]

export const QUOTE_LINES = [
  'מזמינה אתכם להתאהב בעצמכם מחדש —',
  'מרחב בטוח להיות בנוכחות,',
  'ולגלות תוך המסע המטורף',
  'התעוררות חדשה.',
]

export const PLANS = [
  {
    id: 'monthly',
    label: 'מנוי חודשי',
    price: '99',
    per: 'לחודש · ביטול בכל עת',
    features: ['גישה לכל השיעורים', 'שיעורים חדשים כל שבוע', 'ביטול בכל עת'],
    cta: 'הצטרפי עכשיו',
    badge: null,
    featured: false,
  },
  {
    id: 'yearly',
    label: 'מנוי שנתי',
    price: '990',
    per: 'לשנה · במקום \u2066₪1,188\u2069',
    features: ['כל יתרונות המנוי החודשי', 'חסכון של \u2066₪198\u2069 בשנה', 'תשלום אחד, שנה שלמה של תנועה'],
    cta: 'הצטרפי ושמרי',
    badge: 'חסכון 17%',
    featured: true,
  },
] as const

// Sample FAQ copy — to be confirmed with Noa.
export const FAQ = [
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
    a: 'בכל מכשיר עם דפדפן: מחשב, טאבלט או נייד. מתחברת וממשיכה מאיפה שעצרת.',
  },
  {
    q: 'אפשר לבטל את המנוי?',
    a: 'בכל רגע, מתוך האזור האישי. הגישה נשארת פעילה עד סוף תקופת החיוב.',
  },
]
