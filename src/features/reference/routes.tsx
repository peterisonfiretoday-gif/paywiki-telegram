import type { RouteObject } from 'react-router'

export const routes: RouteObject[] = [
  { path: 'glossary', lazy: async () => ({ Component: (await import('./GlossaryIndex')).default }) },
  { path: 'glossary/:term', lazy: async () => ({ Component: (await import('./GlossaryTerm')).default }) },
  { path: 'mcc', lazy: async () => ({ Component: (await import('./MccIndex')).default }) },
  { path: 'mcc/:code', lazy: async () => ({ Component: (await import('./MccDetail')).default }) },
  { path: 'compare', lazy: async () => ({ Component: (await import('./CompareIndex')).default }) },
  { path: 'compare/:pair', lazy: async () => ({ Component: (await import('./ComparePair')).default }) },
  { path: 'pricing', lazy: async () => ({ Component: (await import('./Pricing')).default }) },
]
