import type { MetadataRoute } from 'next'
import { LEGAL_VERSION, SITE_URL } from '@/config/site'

// sitemap.xml — public pages only. The library (/videos), the profile and the admin
// sit behind a sign-in and are disallowed in robots.ts.
const PAGES: { path: string; priority: number; changeFrequency: 'weekly' | 'monthly' | 'yearly'; legal?: boolean }[] = [
  { path: '/', priority: 1, changeFrequency: 'weekly' },
  { path: '/packages', priority: 0.9, changeFrequency: 'monthly' },
  { path: '/register', priority: 0.7, changeFrequency: 'yearly' },
  { path: '/login', priority: 0.5, changeFrequency: 'yearly' },
  { path: '/terms', priority: 0.3, changeFrequency: 'yearly', legal: true },
  { path: '/privacy', priority: 0.3, changeFrequency: 'yearly', legal: true },
  { path: '/health', priority: 0.3, changeFrequency: 'yearly', legal: true },
  { path: '/accessibility', priority: 0.3, changeFrequency: 'yearly', legal: true },
  { path: '/cancel', priority: 0.3, changeFrequency: 'yearly', legal: true },
]

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map(({ path, priority, changeFrequency, legal }) => ({
    url: `${SITE_URL}${path === '/' ? '' : path}`,
    changeFrequency,
    priority,
    // The legal documents carry their own "last updated" date.
    ...(legal ? { lastModified: LEGAL_VERSION } : {}),
  }))
}
