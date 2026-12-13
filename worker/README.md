# dispatch-proxy

Cloudflare Worker powering [The Dispatch](https://news.aryanaryn.me): serves an edge-cached public NewsAPI feed via a Worker secret (`NEWSAPI_KEY`), acts as a CORS proxy for optional user-supplied keys, and computes semantic article embeddings via Cloudflare Workers AI.

## Routes

- `GET /health` — returns `{"status":"ok","worker":"dispatch-proxy","publicFeed":true|false}`
- `GET /public/v2/top-headlines` & `GET /public/v2/everything` — edge-cached public endpoints using the Worker secret `NEWSAPI_KEY` (2-hour TTL on headlines, 30-minute TTL on search; falls back to stale cache if upstream errors)
- `GET /v2/<endpoint>?<params>` — pass-through CORS proxy for users supplying their own key via `X-Api-Key`
- `POST /embed` — returns 384-dim embeddings from `@cf/baai/bge-small-en-v1.5` (up to 25 texts per call)

---

## Setup

### 1. Update `worker/wrangler.toml`

Set `ALLOWED_ORIGIN` to your frontend domain:

```toml
[vars]
ALLOWED_ORIGIN = "https://news.aryanaryn.me"
```

### 2. Store your `NEWSAPI_KEY` secret in Cloudflare

```bash
cd worker
npm install
npx wrangler secret put NEWSAPI_KEY
```

Or add it in the Cloudflare Dashboard under **Workers & Pages → dispatch-proxy → Settings → Variables and Secrets → Add (Secret)** with name `NEWSAPI_KEY`.

*(Optional)* For shared global caching across all Cloudflare edge locations, create a KV namespace (`npx wrangler kv namespace create FEED_CACHE`) and bind it in `worker/wrangler.toml` as `binding = "FEED_CACHE"`. Without KV, the Worker still caches via isolate memory and the Cache API on custom domains.

### 3. Deploy

```bash
npm run deploy
```

Copy the printed worker URL into `.env` (`VITE_PROXY_URL=...`) and the GitHub repo variable of the same name.

### 4. Test it

```bash
curl https://dispatch-proxy.<YOUR_ACCOUNT>.workers.dev/health
# {"status":"ok","worker":"dispatch-proxy","publicFeed":true}

curl "https://dispatch-proxy.<YOUR_ACCOUNT>.workers.dev/public/v2/top-headlines?language=en&pageSize=1"
```

---

## GitHub Actions auto-deploy

Pushing any file under `worker/` to `main` or `master` deploys the worker via `.github/workflows/deploy-worker.yml`.

1. Go to your GitHub repo → **Settings → Secrets and variables → Actions → New repository secret**
2. Add `CF_API_TOKEN` using Cloudflare's **Edit Cloudflare Workers** token template.
3. Cloudflare preserves your `NEWSAPI_KEY` secret across automated deployments.
