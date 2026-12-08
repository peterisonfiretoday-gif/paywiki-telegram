import { Navigate, type RouteObject } from 'react-router'

export const routes: RouteObject[] = [
  { path: 'product-growth-panel', lazy: async () => ({ Component: (await import('./PanelScreen')).default }) },
  { path: 'merchant-growth-panel', element: <Navigate to="/product-growth-panel" replace /> },
  { path: 'account/growth-panel', lazy: async () => ({ Component: (await import('./PanelAccount')).default }) },
  { path: 'account/growth-panel/apply', lazy: async () => ({ Component: (await import('./ApplyForm')).default }) },
]
