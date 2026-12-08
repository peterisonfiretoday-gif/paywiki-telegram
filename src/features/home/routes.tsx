import type { RouteObject } from 'react-router'

export const routes: RouteObject[] = [
  { index: true, lazy: async () => ({ Component: (await import('./Home')).default }) },
  { path: 'search', lazy: async () => ({ Component: (await import('./SearchScreen')).default }) },
  { path: 'menu', lazy: async () => ({ Component: (await import('./MenuScreen')).default }) },
  { path: 'settings', lazy: async () => ({ Component: (await import('./SettingsScreen')).default }) },
]
