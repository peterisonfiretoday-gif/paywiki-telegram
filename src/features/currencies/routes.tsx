import type { RouteObject } from 'react-router'

export const routes: RouteObject[] = [
  { path: 'currencies', lazy: async () => ({ Component: (await import('./CurrenciesIndex')).default }) },
  { path: 'currencies/:code', lazy: async () => ({ Component: (await import('./CurrencyDetail')).default }) },
]
