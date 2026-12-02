import { CONTACT, PRICES, SEO, SITE, SITE_URL } from '@/config/site'

/*
 * schema.org data for search engines (rendered on the homepage). It states only what the page
 * itself says: who she is, what the site offers, and what it costs. The spelling variants of her
 * name live in `alternateName`, so a near-miss search still finds her.
 */
export function StructuredData({ about, image }: { about: string; image: string }) {
  const person = {
    '@type': 'Person',
    '@id': `${SITE_URL}/#noa`,
    name: SITE.name,
    alternateName: SEO.alsoKnownAs,
    jobTitle: 'מורה לתנועה ונשימה',
    description: about,
    url: SITE_URL,
    image: `${SITE_URL}${image}`,
    knowsAbout: SEO.topics,
    ...(CONTACT.instagram ? { sameAs: [CONTACT.instagram] } : {}),
  }
  const website = {
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    url: SITE_URL,
    name: SITE.name,
    alternateName: [SEO.nameEn, 'נועה גורלניק — תנועה ונשימה'],
    description: SITE.description,
    inLanguage: 'he-IL',
    publisher: { '@id': `${SITE_URL}/#noa` },
  }
  const service = {
    '@type': 'Service',
    '@id': `${SITE_URL}/#library`,
    name: 'ספריית שיעורי וידאו אונליין — נועה גורלניק',
    serviceType: 'שיעורי פילאטיס ופלייסטיק מוקלטים',
    provider: { '@id': `${SITE_URL}/#noa` },
    areaServed: { '@type': 'Country', name: 'Israel' },
    availableChannel: { '@type': 'ServiceChannel', serviceUrl: `${SITE_URL}/packages` },
    offers: [
      { '@type': 'Offer', name: 'מנוי חודשי', price: PRICES.monthly, priceCurrency: 'ILS', url: `${SITE_URL}/packages`, availability: 'https://schema.org/InStock' },
      { '@type': 'Offer', name: 'מנוי שנתי', price: PRICES.yearly, priceCurrency: 'ILS', url: `${SITE_URL}/packages`, availability: 'https://schema.org/InStock' },
    ],
  }
  const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': [person, website, service] }).replace(/</g, '\\u003c')
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />
}
