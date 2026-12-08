import type { RouteObject } from 'react-router'

export const routes: RouteObject[] = [
  { path: 'countries', lazy: async () => ({ Component: (await import('./CountriesIndex')).default }) },
  { path: 'countries/:slug', lazy: async () => ({ Component: (await import('./CountryDetail')).default }) },
]
