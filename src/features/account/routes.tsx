import type { RouteObject } from 'react-router'

export const routes: RouteObject[] = [
  { path: 'account', lazy: async () => ({ Component: (await import('./AccountOverview')).default }) },
  { path: 'account/profile', lazy: async () => ({ Component: (await import('./ProfileScreen')).default }) },
  { path: 'account/favourites', lazy: async () => ({ Component: (await import('./FavouritesScreen')).default }) },
  { path: 'account/notifications', lazy: async () => ({ Component: (await import('./NotificationsScreen')).default }) },
  { path: 'account/flows', lazy: async () => ({ Component: (await import('./FlowsScreen')).default }) },
  { path: 'account/purchases', lazy: async () => ({ Component: (await import('./PurchasesScreen')).default }) },
  { path: 'account/security', lazy: async () => ({ Component: (await import('./SecurityScreen')).default }) },
]
