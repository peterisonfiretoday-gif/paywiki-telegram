import type { RouteObject } from 'react-router'

/**
 * Paths mirror the site: /status, /status/payment-methods/:slug, /status/banks/:slug,
 * /status/incidents/:id, /status/providers/:key. The entity screen also answers the short
 * forms /status/method/:slug and /status/bank/:slug.
 */
export const routes: RouteObject[] = [
  { path: 'status', lazy: async () => ({ Component: (await import('./StatusIndex')).default }) },
  { path: 'status/incidents/:id', lazy: async () => ({ Component: (await import('./StatusIncident')).default }) },
  { path: 'status/providers/:key', lazy: async () => ({ Component: (await import('./StatusProvider')).default }) },
  { path: 'status/:kind/:slug', lazy: async () => ({ Component: (await import('./StatusEntity')).default }) },
]
