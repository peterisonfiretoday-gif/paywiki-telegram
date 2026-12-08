import type { RouteObject } from 'react-router'

export const routes: RouteObject[] = [
  { path: 'banks', lazy: async () => ({ Component: (await import('./BanksIndex')).default }) },
  { path: 'banks/:slug', lazy: async () => ({ Component: (await import('./BankDetail')).default }) },
]
