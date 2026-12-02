import Link from 'next/link'

export const metadata = { title: 'מעבדת עיצוב — נועה גורלניק', robots: { index: false } }

const directions = [
  { href: '/lab/a', code: 'A', name: 'מגזין בתנועה', note: 'טיפוגרפיה ענקית, קרם ושחור חם, תנועה מכוריאוגרפת בגלילה' },
  { href: '/lab/b', code: 'B', name: 'נשימה', note: 'צורות אורגניות שנושמות, חול וטרקוטה, רך ומעוגל' },
  { href: '/lab/fonts', code: 'F', name: 'השוואת פונטים', note: 'שמונה אפשרויות לפונט — אותו תוכן בכל אחת' },
  { href: '/lab/c', code: 'C', name: 'סטודיו קולנועי', note: 'כהה וחם, אור זהוב, ספריית השיעורים במרכז' },
]

export default function LabIndex() {
  return (
    <main style={{ minHeight: '100svh', background: '#FDFCFA', color: '#1A1410', padding: '10vh 6vw' }}>
      <p style={{ fontSize: 12, letterSpacing: '0.25em', color: '#A39888' }}>מעבדת עיצוב</p>
      <h1 style={{ fontSize: 'clamp(2rem,6vw,4rem)', fontWeight: 300, margin: '0.4em 0 1.2em' }}>שלושה כיוונים לדף הבית</h1>
      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 16, maxWidth: 720 }}>
        {directions.map((d) => (
          <li key={d.href}>
            <Link
              href={d.href}
              style={{ display: 'flex', gap: 24, alignItems: 'baseline', padding: '24px 28px', border: '1px solid #EBE5DC', background: '#fff', textDecoration: 'none', color: 'inherit' }}
            >
              <span style={{ fontSize: 40, fontWeight: 300, color: '#C9A871' }}>{d.code}</span>
              <span>
                <strong style={{ fontSize: 20, fontWeight: 500 }}>{d.name}</strong>
                <br />
                <span style={{ color: '#5C4D3C', fontSize: 15 }}>{d.note}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  )
}
