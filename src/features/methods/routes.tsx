import type { RouteObject } from 'react-router'

export const routes: RouteObject[] = [
  { path: 'payment-methods', lazy: async () => ({ Component: (await import('./MethodsIndex')).default }) },
  { path: 'payment-methods/:slug', lazy: async () => ({ Component: (await import('./MethodDetail')).default }) },
]
