# pay.wiki — Telegram Mini App (prototype)

A Telegram Mini App that mirrors [pay.wiki](https://pay.wiki): the payment-methods corpus, banks,
countries, currencies, the map, news, calendar, service status, glossary, MCC codes, comparisons,
the inquiry shop, payment-flow requests, the product growth panel and the account area.

It is a **working prototype**. With a publishable key in the build it reads the catalogue live
from production Supabase (read only, see [Live data](#live-data)) and checks the Telegram sign-in on
a server ([Telegram sign-in](#telegram-sign-in)). Without one, or when the database cannot be reached,
it runs on a bundled snapshot. Everything a reader creates (favourites, cart, inquiries, flow
requests, growth-panel set-up, profile) is still stored on the device.

## Stack

| Layer      | Choice                                                                                   |
| ---------- | ---------------------------------------------------------------------------------------- |
| Build      | Vite 8, TypeScript 7                                                                     |
| UI         | React 19, Tailwind CSS 4 (CSS-first theme with the pay.wiki tokens), lucide icons        |
| Routing    | react-router 8, hash routes that mirror the site's paths (`/payment-methods/pix`, …)     |
| Telegram   | The official `telegram-web-app.js` (Bot API 10.x) behind a typed wrapper, `src/tg`       |
| Map        | d3-geo orthographic globe on canvas, the site's own country shapes (`public/geo`)        |
| Data       | Static JSON in `public/data`, fetched once and cached                                    |

### Telegram features in use

- Native **Back button** with a handler stack: an open sheet or wizard step closes before the route changes.
- Native **Main / Secondary bottom buttons** for the primary action of a screen (7.10+), with an in-app bar as fallback.
- **Settings button**, **haptic feedback**, **closing confirmation** while a form has unsent input.
- **Theme**: follows the Telegram colour scheme (or the reader's choice) with the pay.wiki light and dark
  palettes; header, background and bottom-bar colours are set to match.
- **Full screen** (8.0+), **safe-area and content-safe-area insets**, stable viewport height, vertical-swipe guard.
- **CloudStorage** mirror for settings and favourites, so they follow the account across devices.
- **Add to home screen**, **LocationManager** ("My market" on the map), share via `t.me/share`,
  **deep links** (`?startapp=<base64url path>` opens the named screen).
- Identity: the Telegram user is the account. The signed `initData` is verified server-side by the
  `telegram-auth` Edge Function; Settings shows the result.

Every call is version-gated, so the same build runs in an older Telegram client and in a plain browser.

## Run

```bash
npm install
npm run dev        # http://localhost:5273
npm run build      # typecheck + static build in dist/
npm test           # unit tests (initData check, live mappers)
```

The build is fully static (`base: './'`, hash routing): it can be served from any HTTPS host or
sub-path. A push to `main` builds and publishes it to GitHub Pages (`.github/workflows/pages.yml`). To open it in Telegram, host `dist/` on HTTPS and set that URL as the bot's Mini App /
menu-button URL in BotFather. Optional build-time variables for share links:

```bash
VITE_TG_BOT=<bot username> VITE_TG_APP=<mini app short name> npm run build
```

## Live data

Production only: the project ref `leogifisvllxdauikfjg` is fixed in `src/lib/live/config.ts`, so a
build cannot point at the test project.

| Dataset | Source |
| --- | --- |
| Payment methods, banks, bank ↔ method links | `public.payment_methods` (named columns only), `banks`, `bank_payment_methods` |
| News | `public.news_articles` (published), `news_article_payment_methods` |
| Exchange rates | `public.exchange_rates`, latest row per currency |
| Service status | `outage.entities`, `entity_status`, `incidents` (open + last 200 resolved), `upstreams` |
| Country method and bank counts | recounted from the live catalogue |
| Countries, currencies, glossary, MCC, calendar, comparisons, flows, pages | bundled snapshot (the site builds these in code) |

The app calls the Data API directly with the publishable key; Row Level Security and the column
grants decide what it can read, exactly as for pay.wiki itself. No writes. A record that is also in
the snapshot keeps the fields the site derives in code (related methods, comparisons, flows, news
chips); new records get plain defaults and load their icon from pay.wiki. Any failed request falls
back to the snapshot for that dataset, and Settings / the home footer say which source is in use.

```bash
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_… npm run build   # live
VITE_LIVE_DATA=off npm run build                               # force the snapshot
```

For GitHub Pages, set the repository variable `VITE_SUPABASE_PUBLISHABLE_KEY`
(Settings → Secrets and variables → Actions → Variables).

## Telegram sign-in

`supabase/functions/telegram-auth` verifies `Telegram.WebApp.initData` with the bot token
(HMAC-SHA256 with the key `HMAC("WebAppData", bot token)`), refuses data older than 24 hours, and
returns the verified user plus a one-hour session token (HS256, `TG_SESSION_SECRET`). It reads and
writes no table. The check itself is `supabase/functions/_shared/telegramInitData.ts`, covered by
`npm test`.

```bash
supabase secrets set --project-ref leogifisvllxdauikfjg TELEGRAM_BOT_TOKEN=… TG_SESSION_SECRET=$(openssl rand -hex 32)
supabase functions deploy telegram-auth --no-verify-jwt --project-ref leogifisvllxdauikfjg
```

Optional: `TG_ALLOWED_ORIGINS` (comma-separated) limits CORS to the Mini App's origin.

## Layout

```
src/
  tg/telegram.ts        Telegram wrapper: back stack, bottom buttons, haptics, theme, storage, deep links
  lib/                  data loaders, local store, session, search, domain rules ported from the site
  lib/live/             read-only Data API client and row → app mappers (production Supabase)
  ui/                   shared kit: page, sections, rows, chips, sheets, facet filters, forms, toasts
  app/                  shell (header, tab bar, action bar) and the router
  features/<section>/   one folder per site section, each with its own routes.tsx
supabase/functions/    telegram-auth Edge Function and the shared initData check
tests/                  node:test unit tests (npm test)
public/
  data/                 snapshot datasets + static pages exported from the site
  payment-methods/, banks/, flags/, geo/   logos, flags and country shapes
```

## Snapshot data

The bundled data is a **sample of a snapshot taken on 2026-11-18**, rebuilt offline from a local build
cache of the site (no database connection):

- 230 of 593 payment methods (top 180 by popularity, every discontinued one, plus linked ones)
- 172 of 850 banks, 199 countries, 155 currencies with denominations and reference rates
- 48 of 132 news items, 84 calendar entries, 68 monitored services with 100 incidents
- 100 glossary terms, 981 MCC codes, 10 comparisons, 201 flows
- 12 static pages (about, legal, methodology, …) prerendered from the site's own components

Not real, and labelled as such in the app: the per-method adoption shares in the growth panel are
generated sample figures (the real ones are paid data and are not in this repo).

The export pipeline that produced `public/data` runs against a checkout of the site and is kept
outside this repository.

## Scope

1:1 with the public site and the signed-in merchant area. Out of scope: the provider CRM
(`crm.pay.wiki`), billing (off on the site), sign-in screens (Telegram is the identity).

## Licences

Fonts: Archivo, JetBrains Mono, Newsreader (SIL OFL, licence files in `src/assets/fonts`).
Country shapes: amCharts geodata (`public/geo/LICENSE`). Logos are trademarks of their owners.
