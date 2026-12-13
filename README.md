# The Dispatch

> A fast, personalised, NYT-style news and sports aggregator — static React frontend paired with a lightweight, stateless Cloudflare Worker for NewsAPI CORS proxying and AI embeddings.
> 100% AI vibe coded — originally built with Claude Sonnet 4.6.

**Live site:** [news.aryanaryn.me](https://news.aryanaryn.me)
**Repository:** [github.com/AryanAryn/dpn](https://github.com/AryanAryn/dpn)

![React](https://img.shields.io/badge/React-18-61dafb?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-5-646cff?logo=vite&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-green)
![Built with Claude](https://img.shields.io/badge/built%20with-Claude%20Sonnet%204.6-blueviolet?logo=anthropic&logoColor=white)

---

## Features

- **NYT-style layout** — hero grid, three-column band, main + sidebar, editorial strip, and full feed grid across eight sections (`Home`, `World`, `Business`, `Technology`, `Science`, `Health`, `Sports`, `Culture`)
- **Two-tier personalised feed** — instant TF-IDF + NLP ranking on load, asynchronously upgraded in production with semantic cosine similarity via Cloudflare Workers AI embeddings (`@cf/baai/bge-small-en-v1.5`), blended 70% semantic / 30% TF-IDF with exponential recency decay and a source-diversity penalty
- **Interest management** — inspect your top interest tags on the home sidebar; remove individual topics or reset your Feed profile independently of Recently read from the Account page
- **Sports scores** — recent results and upcoming fixtures via TheSportsDB, rendered as horizontally scrollable score bands
- **Sports-aware search** — detects sports queries and surfaces match scores alongside news articles
- **Breaking-news ticker** — continuously scrolling headline strip on the home page
- **Article modal** — in-app preview with HTML stripping, keyboard navigation (`Esc` to close, `Tab` focus trap), and direct links to the original publication
- **Local storage state** — API keys (`dispatch_newsapi_key` and optional `dispatch_sportsdb_key`), Recently read (`dispatch_history`), Feed profile (`dispatch_profile`), removed topics (`dispatch_suppressed`), cached embedding vectors (`dispatch_embed_vec`), and shown-feed state are stored exclusively in browser `localStorage`
- **Per-page titles** — `document.title` updates dynamically on every route change
- **Type system** — Minor Third (×1.200) scale with CSS tokens (`--text-xs` to `--text-6xl`)
- **Responsive & accessible** — mobile-first layout with a hamburger nav, `role="dialog"` modal, `aria-current="page"` on active nav items, keyboard-accessible cards, and `:focus-visible` outlines
- **Google AdSense ready** — `<AdUnit>` component pre-wired; swap in your publisher ID and ad slot IDs
- **Footer pages** — About, Privacy Policy, Terms of Service, and Contact pages included
- **CI/CD** — GitHub Actions builds and deploys the site to GitHub Pages and deploys `worker/` to Cloudflare Workers

---

## Tech Stack

| Layer | Choice |
|---|---|
| Framework | React 18 + Vite 5 |
| Routing | React Router v7 (`BrowserRouter` + static route HTMLs for GitHub Pages) |
| Styling | Plain CSS with design tokens (`src/index.css`) |
| Fonts | Playfair Display · Merriweather · Roboto Condensed |
| NLP | [compromise](https://github.com/spencermountain/compromise) v14 |
| Embeddings | Cloudflare Workers AI · `@cf/baai/bge-small-en-v1.5` (384-dim) |
| News data | [NewsAPI](https://newsapi.org) |
| Sports data | [TheSportsDB](https://www.thesportsdb.com) v1 |
| Ads | Google AdSense |
| CORS proxy & AI | Cloudflare Worker (source in `worker/`) |
| Hosting | GitHub Pages (via GitHub Actions) |

---

## Getting Started

### 1. Clone & install

```bash
git clone https://github.com/AryanAryn/dpn.git
cd dpn
npm install
```

### 2. Configure environment variables

Create a `.env` file in the project root:

```env
NEWSAPI_KEY=                 # local dev only (server-side Vite proxy; never exposed in client JS)
VITE_SPORTSDB_KEY=123        # optional default v1 key ("123" if omitted; users can override in the browser)
VITE_PROXY_URL=              # your Cloudflare Worker URL for production builds
```

> **Public-first + optional personal keys.** In production, the Cloudflare Worker serves an edge-cached public feed using its `NEWSAPI_KEY` secret so crawlers and returning visitors see content immediately. First-time human visitors see a skippable optional setup screen (`dispatch_setup_done`), and users can enter or update personal NewsAPI / TheSportsDB keys anytime in **Account** (`localStorage`: `dispatch_newsapi_key`, `dispatch_sportsdb_key`).

### 3. Site identity (for forks)

Open `src/config.js` and update the identity constants at the top:

```js
export const SITE_NAME      = 'The Dispatch';
export const SITE_OWNER     = 'Your Name';
export const GITHUB_REPO    = 'https://github.com/you/your-fork';
export const GITHUB_PROFILE = 'https://github.com/you';
export const CONTACT_EMAIL  = 'you@example.com';
```

These values are shared across the header, footer, About, Privacy Policy, Terms of Service, and Contact pages.

### 4. Run locally

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). With `NEWSAPI_KEY` in `.env`, the public feed loads right away (or you can add personal keys anytime in **Account**). Vite proxies `/public-newsapi`, `/newsapi`, and `/sportsdb` locally — no CORS issues. Local dev automatically falls back to pure on-device TF-IDF ranking.

### 5. Production build

```bash
npm run build
npm run preview
```

---

## Deploying to GitHub Pages

The deployment workflow lives at `.github/workflows/deploy.yml` (runs on pushes to `main` or `master` when files outside `worker/` change, or manually via `workflow_dispatch`).

1. **Enable Pages**: Settings → Pages → Source → **GitHub Actions**
2. **Add secret** (optional — Settings → Secrets and variables → Actions → Secrets):

   | Secret | Value |
   |---|---|
   | `VITE_SPORTSDB_KEY` | Optional fallback default v1 key (`123` if omitted; users can also set their own in Setup or Account) |

3. **Add variable** (Settings → Secrets and variables → Actions → Variables):

   | Variable | Value |
   |---|---|
   | `VITE_PROXY_URL` | your Cloudflare Worker URL |

4. Push to `main` (or trigger manually) — the workflow builds and deploys automatically.

---

## Recommendation Engine

Feed ranking runs in two phases so the page renders immediately without blocking:

| Phase | When | Method |
|---|---|---|
| **1 — TF-IDF** | Immediate (synchronous) | Named-entity phrase & noun extraction via `compromise`; exponential recency decay (3-day half-life); 22% source-diversity penalty per repeated outlet |
| **2 — Semantic** | Asynchronous after articles load (prod) | Vectors fetched from `POST /embed` on the Cloudflare Worker; user taste vector averages up to the last 30 read articles; blended 70% cosine similarity + 30% TF-IDF |

When a semantic profile exists, articles without a cached embedding vector yet are scored using their TF-IDF weight alone (`0.3 * normTf`) rather than receiving a semantic boost.

Vectors are cached in `localStorage` under `dispatch_embed_vec` (capped at 300 entries). Your reading history, suppressed terms, and taste profile stay in the browser; only public article titles and short descriptions (up to 512 characters) are sent to `POST /embed`.

---

## Cloudflare Worker (Public Cache + CORS Proxy + AI Embeddings)

The worker in `worker/` provides four routes:

1. **`GET /health`** — returns `{"status":"ok","worker":"dispatch-proxy","publicFeed":true|false}` for health checks.
2. **`GET /public/v2/*`** — edge-cached public feed (`/v2/top-headlines` cached 2 hours, `/v2/everything` cached 30 minutes) using the encrypted Worker secret `NEWSAPI_KEY`, with stale fallback if upstream errors.
3. **`GET /v2/*`** — pass-through CORS proxy for users supplying their own `X-Api-Key` header, restricted to `ALLOWED_ORIGIN` in `worker/wrangler.toml`.
4. **`POST /embed`** — accepts up to 25 article texts per call and returns 384-dimensional vectors from `@cf/baai/bge-small-en-v1.5` via the [Cloudflare Workers AI](https://developers.cloudflare.com/workers-ai/) `[ai]` binding.

```bash
npm install -g wrangler
wrangler login
cd worker && npm install
npx wrangler secret put NEWSAPI_KEY   # store your NewsAPI key encrypted on Cloudflare
npm run deploy
```

Copy the printed worker URL into `.env` (`VITE_PROXY_URL=...`) and the GitHub repository variable of the same name.

> **CF AI binding** is declared in `worker/wrangler.toml` under `[ai]` and requires no extra secrets.

> **CI/CD**: pushing changes under `worker/` triggers `.github/workflows/deploy-worker.yml`. Requires a `CF_API_TOKEN` secret with *Workers Scripts: Edit* permission. Cloudflare preserves your `NEWSAPI_KEY` secret across automated deploys.

---

## Project Structure

```
src/
├── api/
│   ├── newsApi.js                  # NewsAPI wrapper · 5-min cache · fetchEmbeddings()
│   └── sportsApi.js                # TheSportsDB wrapper
├── components/
│   ├── cards/                      # CardMeta · HeroMain · HeroSecondary · ColCard · ListCard · FeedCard · EditorialCard
│   ├── sports/                     # ScoreCard · ScoresBand
│   ├── AdUnit.jsx
│   ├── ArticleModal.jsx
│   ├── BackButton.jsx
│   ├── Footer.jsx
│   ├── Masthead.jsx
│   ├── SectionHead.jsx
│   └── Ticker.jsx
├── context/
│   └── PersonalizationContext.jsx  # history · topic suppression · full reset
├── hooks/
│   ├── useNews.js
│   └── useSports.js
├── pages/
│   ├── AboutPage.jsx
│   ├── AccountPage.jsx
│   ├── AuthPage.jsx
│   ├── CategoryPage.jsx
│   ├── ContactPage.jsx
│   ├── HomePage.jsx
│   ├── PrivacyPolicyPage.jsx
│   ├── SearchPage.jsx
│   └── TermsPage.jsx
├── utils/
│   ├── recommend.js                # TF-IDF + NLP · cosine similarity · semantic blended ranking
│   └── time.js
├── App.jsx                         # Routing, legacy hash redirect, canonical sync, and app shell
├── main.jsx                        # React root mount
├── config.js                       # Site identity, API config, nav sections, localStorage keys
└── index.css                       # Design tokens + full stylesheet
public/
├── ads.txt                         # Google AdSense authorized seller declaration
├── CNAME                           # Custom domain for GitHub Pages
├── robots.txt                      # Allows all crawlers; points to sitemap
└── sitemap.xml                     # Sitemap of all public section & policy routes
worker/
├── package.json
├── README.md
├── wrangler.toml                   # [ai] binding and ALLOWED_ORIGIN config
└── src/index.js                    # /health · /public/v2/* cached feed · /v2/* CORS proxy · /embed
```

---

## Google AdSense

The publisher ID is configured in `index.html` and `src/config.js`. To use your own:

1. Replace `ADSENSE_PUB_ID` in `src/config.js`
2. Replace the `<script>` tag in `index.html`
3. Update the `slot` prop on each `<AdUnit>` in `HomePage.jsx` and `CategoryPage.jsx`

---

## Built with AI

This project was **100% AI vibe coded** — generated through conversational prompting, originally built with **[Claude Sonnet 4.6](https://www.anthropic.com/claude)** (Anthropic).

---

## License

MIT — fork freely.
