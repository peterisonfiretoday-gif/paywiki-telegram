import type { RouteObject } from 'react-router'

export const routes: RouteObject[] = [
  { path: 'flows', lazy: async () => ({ Component: (await import('./FlowWizard')).default }) },
  { path: 'flows/requests/:ref', lazy: async () => ({ Component: (await import('./FlowReceipt')).default }) },
]
