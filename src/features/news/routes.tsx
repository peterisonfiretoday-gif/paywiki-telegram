import type { RouteObject } from 'react-router'

export const routes: RouteObject[] = [
  { path: 'news', lazy: async () => ({ Component: (await import('./NewsIndex')).default }) },
  { path: 'news/:slug', lazy: async () => ({ Component: (await import('./NewsDetail')).default }) },
]
