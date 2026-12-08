import { Suspense, useEffect, useRef } from 'react'
import { Link, Outlet, ScrollRestoration, useLocation, useNavigate, useRouteError } from 'react-router'
import { ChevronLeft, Globe2, House, LayoutGrid, Newspaper, Search, ShoppingBag, Menu as MenuIcon } from 'lucide-react'
import { Button, Empty, Loading, Page, PayWikiLogo, Toaster } from '@/ui'
import { cx, initials } from '@/lib/format'
import { useStore } from '@/lib/store'
import {
  goBack,
  haptic,
  nativeActions,
  nativeBack,
  paintChrome,
  repaintActions,
  setFullscreen,
  setHapticsEnabled,
  setRouteBack,
  startPath,
  tgUser,
  useBackVisible,
  useBottomActionsState,
  useSettingsButton,
  useSystemScheme,
} from '@/tg/telegram'

const TABS = [
  { to: '/', label: 'Home', icon: House, match: (p: string) => p === '/' || p.startsWith('/search') },
  { to: '/payment-methods', label: 'Methods', icon: LayoutGrid, match: (p: string) => p.startsWith('/payment-methods') || p.startsWith('/compare') },
  { to: '/map', label: 'Map', icon: Globe2, match: (p: string) => p.startsWith('/map') },
  { to: '/news', label: 'News', icon: Newspaper, match: (p: string) => p.startsWith('/news') },
  { to: '/menu', label: 'Menu', icon: MenuIcon, match: (p: string) => !['/', '/search', '/payment-methods', '/compare', '/map', '/news'].some((r) => (r === '/' ? p === '/' : p.startsWith(r))) },
] as const

const ROOTS = new Set(['/', '/payment-methods', '/map', '/news', '/menu'])

function parentOf(path: string): string {
  const parts = path.split('/').filter(Boolean)
  if (parts.length <= 1) return parts[0] && !ROOTS.has(`/${parts[0]}`) ? '/menu' : '/'
  return `/${parts.slice(0, -1).join('/')}`
}

/** Theme: the reader's choice, else Telegram's scheme (or the OS in a browser). */
function useTheme() {
  const choice = useStore((s) => s.settings.theme)
  const system = useSystemScheme()
  const scheme = choice === 'system' ? system : choice
  useEffect(() => {
    document.documentElement.classList.toggle('dark', scheme === 'dark')
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', scheme === 'dark' ? '#16191D' : '#F4F5F5')
    paintChrome(scheme)
    repaintActions()
  }, [scheme])
}

function Avatar() {
  const user = tgUser()
  const name = user ? [user.first_name, user.last_name].filter(Boolean).join(' ') : 'Guest'
  return (
    <Link to="/account" aria-label="Account" className="flex h-9 w-9 items-center justify-center" onClick={() => haptic.tap()}>
      {user?.photo_url ? (
        <img src={user.photo_url} alt="" className="h-7 w-7 rounded-full border border-border object-cover" />
      ) : (
        <span className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card font-mono text-[10px] text-muted-foreground">{initials(name) || 'G'}</span>
      )}
    </Link>
  )
}

function Header() {
  const backVisible = useBackVisible()
  const cartCount = useStore((s) => s.cart.length)
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-sm" style={{ paddingTop: 'var(--safe-top)' }}>
      <div className="mx-auto flex h-[var(--header-h)] w-full max-w-[680px] items-center justify-between gap-2 pl-3 pr-2">
        <div className="flex min-w-0 items-center gap-1">
          {!nativeBack && backVisible && (
            <button type="button" aria-label="Back" onClick={goBack} className="-ml-2 flex h-9 w-8 items-center justify-center text-foreground/80">
              <ChevronLeft className="h-5 w-5" aria-hidden />
            </button>
          )}
          <Link to="/" aria-label="pay.wiki home" className="flex h-9 items-center px-1">
            <PayWikiLogo size={20} />
          </Link>
        </div>
        <div className="flex items-center">
          {cartCount > 0 && (
            <Link to="/cart" aria-label={`Inquiry cart, ${cartCount}`} className="relative flex h-9 w-9 items-center justify-center text-foreground/80" onClick={() => haptic.tap()}>
              <ShoppingBag className="h-[18px] w-[18px]" aria-hidden />
              <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 font-mono text-[9.5px] text-accent-foreground">{cartCount}</span>
            </Link>
          )}
          <Link to="/search" aria-label="Search" className="flex h-9 w-9 items-center justify-center text-foreground/80" onClick={() => haptic.tap()}>
            <Search className="h-[18px] w-[18px]" aria-hidden />
          </Link>
          <Avatar />
        </div>
      </div>
    </header>
  )
}

function TabBar() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  return (
    <nav
      aria-label="Sections"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 backdrop-blur-sm"
      style={{ paddingBottom: 'var(--safe-bottom)' }}
    >
      <div className="mx-auto grid h-[var(--tabbar-h)] w-full max-w-[680px] grid-cols-5">
        {TABS.map((t) => {
          const active = t.match(pathname)
          const Icon = t.icon
          return (
            <button
              key={t.to}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => {
                haptic.select()
                if (pathname === t.to) window.scrollTo({ top: 0, behavior: 'smooth' })
                else navigate(t.to)
              }}
              className={cx('flex flex-col items-center justify-center gap-1 transition-colors', active ? 'text-accent' : 'text-muted-foreground')}
            >
              <Icon className="h-5 w-5" strokeWidth={active ? 2.2 : 1.8} aria-hidden />
              <span className="font-mono text-[9.5px] uppercase tracking-[0.1em]">{t.label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}

/** Browser and old-client stand-in for Telegram's native Main / Secondary buttons. */
function ActionBar() {
  const { main, secondary } = useBottomActionsState()
  const visible = !nativeActions && (!!main || !!secondary)
  useEffect(() => {
    document.documentElement.style.setProperty('--action-h', visible ? '64px' : '0px')
    return () => document.documentElement.style.setProperty('--action-h', '0px')
  }, [visible])
  if (!visible) return null
  return (
    <div
      className="fixed inset-x-0 z-40 border-t border-border bg-card/95 backdrop-blur-sm"
      style={{ bottom: 'calc(var(--tabbar-h) + var(--safe-bottom))' }}
    >
      <div className="mx-auto flex h-16 w-full max-w-[680px] items-center gap-2 px-4">
        {secondary && (
          <Button variant="outline" size="lg" disabled={secondary.disabled || secondary.loading} onClick={secondary.onClick} className="flex-1">
            {secondary.text}
          </Button>
        )}
        {main && (
          <Button variant="primary" size="lg" disabled={main.disabled || main.loading} onClick={main.onClick} className="flex-[2]">
            {main.loading ? 'Working…' : main.text}
          </Button>
        )}
      </div>
    </div>
  )
}

export function Shell() {
  useTheme()
  const location = useLocation()
  const navigate = useNavigate()
  const haptics = useStore((s) => s.settings.haptics)
  const fullscreen = useStore((s) => s.settings.fullscreen)
  const booted = useRef(false)

  useEffect(() => setHapticsEnabled(haptics), [haptics])
  useEffect(() => setFullscreen(fullscreen), [fullscreen])
  useSettingsButton(() => navigate('/settings'))

  // A deep link (t.me/<bot>/<app>?startapp=…) opens straight on the screen it names.
  useEffect(() => {
    if (booted.current) return
    booted.current = true
    const path = startPath()
    if (path && path !== location.pathname) navigate(path)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Telegram's Back button: shown on every screen that is not a tab root.
  useEffect(() => {
    const canGoBack = !ROOTS.has(location.pathname)
    setRouteBack(canGoBack, () => {
      const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
      if (idx > 0) navigate(-1)
      else navigate(parentOf(location.pathname), { replace: true })
    })
  }, [location.pathname, navigate])

  return (
    <div className="flex min-h-[var(--tg-viewport-stable-height,100dvh)] flex-col">
      <Header />
      <main className="flex-1" style={{ paddingBottom: 'calc(var(--tabbar-h) + var(--action-h) + var(--safe-bottom))' }}>
        <Suspense fallback={<Loading />}>
          <Outlet />
        </Suspense>
      </main>
      <ActionBar />
      <TabBar />
      <Toaster />
      <ScrollRestoration />
    </div>
  )
}

export function NotFound() {
  return (
    <Page className="pt-10">
      <Empty title="This page is not in the app." action={<Button variant="outline" to="/">Back to the start</Button>}>
        The entry may have moved, or it is not part of this sample.
      </Empty>
    </Page>
  )
}

export function RouteError() {
  const error = useRouteError() as Error | undefined
  return (
    <div className="mx-auto max-w-[680px] px-4 pt-16">
      <Empty title="Something went wrong on this screen." action={<Button variant="outline" onClick={() => window.location.reload()}>Reload</Button>}>
        {error?.message ?? 'Unknown error'}
      </Empty>
    </div>
  )
}
