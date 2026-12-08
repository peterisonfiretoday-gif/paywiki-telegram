# pay.wiki — Telegram Mini App (prototype)

A Telegram Mini App that mirrors [pay.wiki](https://pay.wiki): the payment-methods corpus, banks,
countries, currencies, the map, news, calendar, service status, glossary, MCC codes, comparisons,
the inquiry shop, payment-flow requests, the product growth panel and the account area.

It is a **working prototype with sample data and no backend**. Nothing here talks to the live
database: the catalogue is a bundled snapshot, and everything a reader creates (favourites, cart,
inquiries, flow requests, growth-panel set-up, profile) is stored on the device.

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
- Identity: the Telegram user (`initDataUnsafe.user`) is the account. A real backend must verify
  `initData` server-side (HMAC) before trusting it; the prototype has no server.

Every call is version-gated, so the same build runs in an older Telegram client and in a plain browser.

## Run

```bash
npm install
npm run dev        # http://localhost:5273
npm run build      # typecheck + static build in dist/
```

The build is fully static (`base: './'`, hash routing): it can be served from any HTTPS host or
sub-path. A push to `main` builds and publishes it to GitHub Pages (`.github/workflows/pages.yml`). To open it in Telegram, host `dist/` on HTTPS and set that URL as the bot's Mini App /
menu-button URL in BotFather. Optional build-time variables for share links:

```bash
VITE_TG_BOT=<bot username> VITE_TG_APP=<mini app short name> npm run build
```

## Layout

```
src/
  tg/telegram.ts        Telegram wrapper: back stack, bottom buttons, haptics, theme, storage, deep links
  lib/                  data loaders, local store ("backend"), search, domain rules ported from the site
  ui/                   shared kit: page, sections, rows, chips, sheets, facet filters, forms, toasts
  app/                  shell (header, tab bar, action bar) and the router
  features/<section>/   one folder per site section, each with its own routes.tsx
public/
  data/                 sample datasets + static pages exported from the site
  payment-methods/, banks/, flags/, geo/   logos, flags and country shapes
```

## Data

The data is a **sample of a snapshot taken on 2026-11-18**, rebuilt offline from a local build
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
