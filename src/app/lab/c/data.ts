/* ─────────────────────────────────────────────────────────────
   Direction C — sample content.
   Categories "נשימה" and "עשו את זה בבית !" are real Vimeo folders;
   everything else here is SAMPLE DATA to be replaced by the API.
   ───────────────────────────────────────────────────────────── */

export type Tone = 'dusk' | 'wood' | 'ember' | 'sage' | 'cream'
export type Motif = 'sun' | 'stick' | 'arc' | 'wave' | 'window'

export type Lesson = {
  id: string
  title: string
  category: string
  minutes: number
  level: 'מתחילות' | 'כל הרמות' | 'מתקדמות'
  blurb: string
  tone: Tone
  motif: Motif
  isNew?: boolean
}

export const NEW_LESSONS: Lesson[] = [
  { id: 'n1', title: 'נשימה שמרככת את הצלעות', category: 'נשימה', minutes: 12, level: 'כל הרמות', blurb: 'שלוש נשימות שמורידות הילוך ומחזירות אותך לגוף.', tone: 'dusk', motif: 'arc', isNew: true },
  { id: 'n2', title: 'פלייסטיק בבית · פתיחת כתפיים', category: 'עשו את זה בבית !', minutes: 24, level: 'מתחילות', blurb: 'מקל עץ אחד, וכל רצועת הכתפיים נפתחת.', tone: 'wood', motif: 'stick', isNew: true },
  { id: 'n3', title: 'חיזוק זרועות מול קיר', category: 'עשו את זה בבית !', minutes: 18, level: 'כל הרמות', blurb: 'הקיר כשותף לתרגול — כוח בלי משקולות.', tone: 'ember', motif: 'window' },
  { id: 'n4', title: 'מרכז יציב, גב ארוך', category: 'כוח', minutes: 32, level: 'מתקדמות', blurb: 'קונטרולוגיה קלאסית: שליטה, דיוק וזרימה.', tone: 'dusk', motif: 'sun' },
  { id: 'n5', title: 'גמישות של בוקר', category: 'גמישות', minutes: 15, level: 'מתחילות', blurb: 'להתמתח לאט, לפני שהיום מתחיל לרוץ.', tone: 'sage', motif: 'wave' },
  { id: 'n6', title: 'תנועה חופשית לסוף היום', category: 'תנועה חופשית', minutes: 21, level: 'כל הרמות', blurb: 'לשחרר את האוטומט ולתת לגוף להוביל.', tone: 'wood', motif: 'arc' },
  { id: 'n7', title: 'מקל, אגן ועמוד שדרה', category: 'פלייסטיק', minutes: 28, level: 'כל הרמות', blurb: 'רצף ספירלי שמעיר את כל השרשרת האחורית.', tone: 'ember', motif: 'stick' },
]

export const LOVED_LESSONS: Lesson[] = [
  { id: 'l1', title: 'עשר דקות של שקט', category: 'נשימה', minutes: 10, level: 'כל הרמות', blurb: '', tone: 'dusk', motif: 'arc' },
  { id: 'l2', title: 'פלייסטיק · זרימה מלאה', category: 'פלייסטיק', minutes: 35, level: 'כל הרמות', blurb: '', tone: 'wood', motif: 'stick' },
  { id: 'l3', title: 'רגליים חזקות, אגן חופשי', category: 'כוח', minutes: 26, level: 'מתקדמות', blurb: '', tone: 'ember', motif: 'sun' },
  { id: 'l4', title: 'לפתוח את הירכיים', category: 'גמישות', minutes: 19, level: 'מתחילות', blurb: '', tone: 'sage', motif: 'wave' },
  { id: 'l5', title: 'קיר, כתפיים, נשימה', category: 'עשו את זה בבית !', minutes: 16, level: 'מתחילות', blurb: '', tone: 'dusk', motif: 'window' },
]

export type Category = {
  slug: string
  name: string
  blurb: string
  count: number
  tone: Tone
  motif: Motif
  subfolders?: string[]
  real?: boolean
}

export const CATEGORIES: Category[] = [
  { slug: 'home', name: 'עשו את זה בבית !', blurb: 'תרגול ביתי מלא — בלי סטודיו, בלי ציוד מיוחד. מזרן, קיר, מקל.', count: 18, tone: 'wood', motif: 'window', subfolders: ['חיזוק זרועות וקיר', 'פלייסטיק בבית'], real: true },
  { slug: 'breath', name: 'נשימה', blurb: 'תרגילי נשימה לשחרור ולהרגעה.', count: 9, tone: 'dusk', motif: 'arc', real: true },
  { slug: 'flystick', name: 'פלייסטיק', blurb: 'עבודה עם מקל עץ — אורך, ספירלות ומרחב.', count: 14, tone: 'ember', motif: 'stick' },
  { slug: 'strength', name: 'כוח', blurb: 'מרכז יציב וגוף שנושא את עצמו.', count: 12, tone: 'dusk', motif: 'sun' },
  { slug: 'flex', name: 'גמישות', blurb: 'טווחי תנועה רכים, בלי מאבק.', count: 11, tone: 'sage', motif: 'wave' },
  { slug: 'free', name: 'תנועה חופשית', blurb: 'ריקוד מודרני, חקירה ומשחק.', count: 7, tone: 'wood', motif: 'arc' },
]

export const PILLARS = [
  { key: 'breath', title: 'נשימה', latin: 'Breath', text: 'כל שיעור מתחיל ונגמר בה. הנשימה מובילה את התנועה, מרגיעה את מערכת העצבים ופותחת מקום בגוף.' },
  { key: 'center', title: 'מרכז', latin: 'Contrology', text: 'שיטת הפילאטיס המקורית: שליטה, דיוק וזרימה. כוח שנבנה מבפנים החוצה — לא ממאמץ, מהקשבה.' },
  { key: 'stick', title: 'המקל', latin: 'Flystick', text: 'מקל עץ פשוט שמאריך את הגוף, מחבר שרשראות שריר ומלמד את הכתפיים והאגן לנוע יחד.' },
  { key: 'range', title: 'כוח וגמישות', latin: 'Strength · Flexibility', text: 'שני צדדים של אותה תנועה. מחזקות את מה שנמתח ומאריכות את מה שהתחזק — כדי שהגוף יהיה גם יציב וגם חופשי.' },
  { key: 'presence', title: 'נוכחות', latin: 'Movement · Awareness', text: 'ריקוד מודרני, חקירה ומשחק. לשחרר את האוטומט שאנחנו חיים בו ולגלות מה הגוף רוצה היום.' },
] as const

export const STEPS = [
  { n: '01', title: 'נרשמות', text: 'פותחות חשבון ובוחרות מנוי חודשי או שנתי. דקה, וזה מאחורייך.' },
  { n: '02', title: 'בוחרות שיעור', text: 'לפי קטגוריה, אורך ורמה — עשר דקות של נשימה או חצי שעה של פלייסטיק.' },
  { n: '03', title: 'מתרגלות בכל מקום', text: 'בסלון, במרפסת, בחופשה. מהטלפון, מהמחשב או מהטלוויזיה.' },
] as const

export const FAQ = [
  { q: 'אני צריכה ניסיון קודם?', a: 'לא. לכל שיעור מסומנים רמה ואורך, ויש בספרייה שיעורים שנבנו במיוחד למתחילות. מתחילות מאיפה שהגוף נמצא היום.' },
  { q: 'איזה ציוד צריך?', a: 'מזרן ומקום לשכב. לשיעורי הפלייסטיק צריך מקל עץ — גם מקל של מטאטא עובד מצוין בהתחלה.' },
  { q: 'אפשר לבטל את המנוי?', a: 'כן, בכל עת ובלי שאלות, ישירות מהאזור האישי. הגישה נשארת פתוחה עד סוף התקופה ששולמה.' },
  { q: 'באילו מכשירים אפשר לצפות?', a: 'בטלפון, בטאבלט, במחשב ובכל טלוויזיה עם דפדפן. ממשיכות בדיוק מהנקודה שבה עצרת.' },
  { q: 'כל כמה זמן עולים שיעורים חדשים?', a: 'סרטונים חדשים עולים לספרייה כל שבוע, בכל הקטגוריות.' },
] as const

export const DISCIPLINES = ['Contrology', 'Flystick', 'כוח', 'גמישות', 'ריקוד מודרני', 'Movement', 'נשימה', 'תודעה'] as const
