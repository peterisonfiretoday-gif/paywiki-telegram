import type { RouteObject } from 'react-router'

export const routes: RouteObject[] = [
  { path: 'shop', lazy: async () => ({ Component: (await import('./ShopScreen')).default }) },
  { path: 'cart', lazy: async () => ({ Component: (await import('./CartScreen')).default }) },
  { path: 'shop/inquiries', lazy: async () => ({ Component: (await import('./InquiryHistory')).default }) },
  { path: 'shop/inquiries/:ref', lazy: async () => ({ Component: (await import('./InquiryDetail')).default }) },
]
