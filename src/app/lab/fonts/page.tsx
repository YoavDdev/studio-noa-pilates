import {
  Assistant,
  Bellefair,
  Bona_Nova,
  Frank_Ruhl_Libre,
  Heebo,
  IBM_Plex_Sans_Hebrew,
  Noto_Serif_Hebrew,
  Rubik,
} from 'next/font/google'
import type { CSSProperties } from 'react'

export const metadata = { title: 'השוואת פונטים — נועה גורלניק', robots: { index: false } }

const frank = Frank_Ruhl_Libre({ subsets: ['hebrew', 'latin'], display: 'swap' })
const heebo = Heebo({ subsets: ['hebrew', 'latin'], display: 'swap' })
const assistant = Assistant({ subsets: ['hebrew', 'latin'], display: 'swap' })
const plex = IBM_Plex_Sans_Hebrew({ subsets: ['hebrew', 'latin'], weight: ['100', '200', '300', '400', '500'], display: 'swap' })
const notoSerif = Noto_Serif_Hebrew({ subsets: ['hebrew', 'latin'], display: 'swap' })
const bellefair = Bellefair({ subsets: ['hebrew', 'latin'], weight: '400', display: 'swap' })
const bona = Bona_Nova({ subsets: ['hebrew', 'latin'], weight: ['400', '700'], display: 'swap' })
const rubik = Rubik({ subsets: ['hebrew', 'latin'], display: 'swap' })

type Pairing = {
  id: string
  name: string
  note: string
  display: string
  displayWeight: number
  body: string
  tracking?: string
}

const pairings: Pairing[] = [
  { id: '1', name: 'Frank Ruhl Libre + Heebo', note: 'הנוכחי — סריף קלאסי, מגזיני', display: frank.style.fontFamily, displayWeight: 300, body: heebo.style.fontFamily },
  { id: '2', name: 'Assistant דק + Assistant', note: 'הכי קרוב לאתר הישן של נועה — סנס דק ונקי', display: assistant.style.fontFamily, displayWeight: 200, body: assistant.style.fontFamily },
  { id: '3', name: 'Heebo דק + Heebo', note: 'סנס גאומטרי, מודרני ושקט', display: heebo.style.fontFamily, displayWeight: 100, body: heebo.style.fontFamily },
  { id: '4', name: 'IBM Plex Sans Hebrew דק', note: 'סנס עכשווי עם אופי, מרגיש "2026"', display: plex.style.fontFamily, displayWeight: 200, body: plex.style.fontFamily },
  { id: '5', name: 'Noto Serif Hebrew + Assistant', note: 'סריף רך ועגול יותר מהנוכחי', display: notoSerif.style.fontFamily, displayWeight: 300, body: assistant.style.fontFamily },
  { id: '6', name: 'Bellefair + Assistant', note: 'סריף אלגנטי ודק, אופנתי', display: bellefair.style.fontFamily, displayWeight: 400, body: assistant.style.fontFamily },
  { id: '7', name: 'Bona Nova + Heebo', note: 'סריף ספרותי עם ניגודיות גבוהה', display: bona.style.fontFamily, displayWeight: 400, body: heebo.style.fontFamily },
  { id: '8', name: 'Rubik קל + Rubik', note: 'סנס מעוגל וחם (הפונט של האתר של בועז)', display: rubik.style.fontFamily, displayWeight: 300, body: rubik.style.fontFamily },
]

const ink = '#1a1410'
const soft = '#4a3f33'
const muted = '#6f6355'
const wood = '#80612f'
const line = '#ddd3c3'

export default function FontLab() {
  return (
    <main style={{ background: '#faf7f1', color: ink, minHeight: '100svh', padding: '8vh 6vw 12vh' }}>
      <p style={{ fontSize: 12, letterSpacing: '0.25em', color: muted, margin: 0 }}>מעבדת עיצוב</p>
      <h1 style={{ fontSize: 'clamp(1.75rem,4vw,3rem)', fontWeight: 300, margin: '0.4em 0 0.3em' }}>שמונה אפשרויות לפונט</h1>
      <p style={{ color: soft, margin: '0 0 6vh', maxWidth: '40rem' }}>
        אותו תוכן בכל אפשרות: כותרת ענק, משפט פתיחה, טקסט רגיל, כפתור, מחיר וכרטיס שיעור. תגיד לי מספר.
      </p>

      {pairings.map((p) => {
        const display: CSSProperties = { fontFamily: p.display, fontWeight: p.displayWeight }
        return (
          <section
            key={p.id}
            id={`font-${p.id}`}
            style={{ borderTop: `1px solid ${ink}`, padding: '5vh 0 8vh', fontFamily: p.body }}
          >
            <header style={{ display: 'flex', gap: 16, alignItems: 'baseline', flexWrap: 'wrap', marginBottom: '4vh' }}>
              <span style={{ ...display, fontSize: 40, color: wood, lineHeight: 1 }}>{p.id}</span>
              <strong style={{ fontWeight: 500 }} dir="ltr">{p.name}</strong>
              <span style={{ color: muted, fontSize: 14 }}>{p.note}</span>
            </header>

            <p style={{ fontSize: 12, letterSpacing: '0.25em', color: muted, margin: '0 0 2vh' }}>מורה לתנועה ונשימה</p>
            <p style={{ ...display, fontSize: 'clamp(3.25rem,13vw,11rem)', lineHeight: 0.95, margin: 0 }}>
              נועה
              <br />
              גורלניק
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: '5vh 5vw', marginTop: '5vh' }}>
              <div>
                <p style={{ ...display, fontSize: 'clamp(1.35rem,2.4vw,1.9rem)', lineHeight: 1.5, margin: 0, color: soft }}>
                  תנועה היא שפה.
                  <br />
                  גופנו הוא בית מקדש —
                  <br />
                  מרחב בטוח לגלות, לחקור, להתעורר.
                </p>
                <p style={{ fontSize: 16, lineHeight: 1.9, color: soft, margin: '3vh 0' }}>
                  מ-2015 נכנסתי להדריך אינספור אנשים ולטפל ממקום של הקשבה, הנאה ולא מאבק — ליצור חיבור של הרמוניה,
                  אהבה וריפוי.
                </p>
                <p style={{ fontSize: 13, letterSpacing: '0.08em', color: wood, margin: 0 }} dir="ltr">
                  Contrology · Flystick · Movement
                </p>
              </div>

              <div>
                <p style={{ ...display, fontSize: 'clamp(2rem,4.5vw,3.5rem)', lineHeight: 1.1, margin: '0 0 3vh' }}>בחרי את המנוי שלך</p>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, borderTop: `1px solid ${line}`, paddingTop: '2vh' }}>
                  <span style={{ ...display, fontSize: 72, lineHeight: 1 }}>₪99</span>
                  <span style={{ color: muted, fontSize: 14 }}>לחודש · ביטול בכל עת</span>
                </div>
                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: '3vh' }}>
                  <span style={{ background: ink, color: '#fdfcfa', padding: '14px 28px', fontSize: 14, letterSpacing: '0.06em' }}>התחילי מסע</span>
                  <span style={{ border: `1px solid ${ink}`, padding: '14px 28px', fontSize: 14, letterSpacing: '0.06em' }}>לספריית השיעורים</span>
                </div>
                <div style={{ borderTop: `1px solid ${line}`, marginTop: '4vh', paddingTop: '2vh' }}>
                  <p style={{ fontSize: 12, letterSpacing: '0.2em', color: muted, margin: 0 }}>נשימה · 14 דק׳</p>
                  <p style={{ ...display, fontSize: 24, lineHeight: 1.3, margin: '0.4em 0 0' }}>ההתחלה! 3 הנקודות של טכניקות נשימה</p>
                </div>
              </div>
            </div>
          </section>
        )
      })}
    </main>
  )
}
