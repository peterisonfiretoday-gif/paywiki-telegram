import type { RouteObject } from 'react-router'

/** Prose pages exported from the site as HTML (public/data/pages/<slug>.html). */
const STATIC = ['about', 'partners', 'press', 'roadmap', 'methodology', 'privacy', 'terms', 'cookies', 'gdpr', 'legal-notice', 'disclaimer'] as const

export const routes: RouteObject[] = [
  ...STATIC.map(
    (slug): RouteObject => ({
      path: slug,
      lazy: async () => {
        const { StaticPage } = await import('./StaticPage')
        return { Component: () => <StaticPage slug={slug} /> }
      },
    }),
  ),
  { path: 'faq', lazy: async () => ({ Component: (await import('./Faq')).default }) },
  { path: 'contact', lazy: async () => ({ Component: (await import('./Contact')).default }) },
]
