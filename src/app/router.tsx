import { createHashRouter, type RouteObject } from 'react-router'
import { Shell, RouteError, NotFound } from './Shell'
import { routes as home } from '@/features/home/routes'
import { routes as methods } from '@/features/methods/routes'
import { routes as banks } from '@/features/banks/routes'
import { routes as countries } from '@/features/countries/routes'
import { routes as currencies } from '@/features/currencies/routes'
import { routes as map } from '@/features/map/routes'
import { routes as news } from '@/features/news/routes'
import { routes as calendar } from '@/features/calendar/routes'
import { routes as reference } from '@/features/reference/routes'
import { routes as status } from '@/features/status/routes'
import { routes as shop } from '@/features/shop/routes'
import { routes as flows } from '@/features/flows/routes'
import { routes as panel } from '@/features/panel/routes'
import { routes as account } from '@/features/account/routes'
import { routes as pages } from '@/features/pages/routes'

/**
 * Paths mirror pay.wiki one to one (/payment-methods/pix, /countries/brazil, /status/method/pix…),
 * so a link copied from the site, or found inside an exported page, opens the same screen here.
 * Hash routing keeps the build host-agnostic: no server rewrites needed.
 */
const children: RouteObject[] = [
  ...home,
  ...methods,
  ...banks,
  ...countries,
  ...currencies,
  ...map,
  ...news,
  ...calendar,
  ...reference,
  ...status,
  ...shop,
  ...flows,
  ...panel,
  ...account,
  ...pages,
  { path: '*', element: <NotFound /> },
]

export const router = createHashRouter([{ path: '/', element: <Shell />, errorElement: <RouteError />, children }])
