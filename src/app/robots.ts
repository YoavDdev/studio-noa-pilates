import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/config/site'

// robots.txt — the public pages are open; the member area, the admin, the API and
// the internal design reference are not for crawlers.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin', '/api/', '/videos', '/profile', '/lab', '/styleguide', '/auth/', '/reset-password', '/unsubscribe'],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
