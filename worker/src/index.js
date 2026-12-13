/**
 * Dispatch News – Cloudflare Worker proxy & public feed cache
 *
 * Routes:
 *   GET  /health         – health check & publicFeed status
 *   POST /embed          – Cloudflare Workers AI text embeddings (@cf/baai/bge-small-en-v1.5)
 *   GET  /public/v2/*    – edge-cached public NewsAPI proxy using Worker secret `env.NEWSAPI_KEY`
 *                          (allows first-time visitors & crawlers to browse without a client key)
 *   GET  /v2/*           – pass-through NewsAPI CORS proxy using the caller's `X-Api-Key` header
 *
 * Environment variables / secrets:
 *   env.NEWSAPI_KEY     (Secret)   – site NewsAPI key for /public/v2/*
 *   env.ALLOWED_ORIGIN  (Var)      – allowed CORS origin (e.g. https://news.aryanaryn.me)
 *   env.AI              (Binding)  – Cloudflare Workers AI binding
 *   env.FEED_CACHE      (Optional) – Cloudflare KV namespace for global cross-POP caching
 */

const UPSTREAM = 'https://newsapi.org';

const PUBLIC_TTL_SECONDS = {
    '/v2/top-headlines': 7200, // 2 hours — keeps 8 sections comfortably within free/dev daily quotas
    '/v2/everything': 1800,    // 30 minutes for search queries
};

const MAX_MEMORY_ENTRIES = 80;
const MEMORY_CACHE = new Map();
const INFLIGHT_PUBLIC = new Map();
const ALLOWED_CATEGORIES = new Set([
    'general',
    'business',
    'technology',
    'science',
    'health',
    'sports',
    'entertainment',
]);
const ALLOWED_SORT_BY = new Set(['relevancy', 'popularity', 'publishedAt']);
const COOLDOWN_KV_KEY = '__upstream_cooldown';
const RATE_LIMIT_COOLDOWN_MS = 10 * 60 * 1000;
const UPSTREAM_TIMEOUT_MS = 10_000;
let upstreamCooldownUntil = 0;

export default {
    async fetch(request, env, ctx) {
        const url = new URL(request.url);

        // ── CORS preflight ────────────────────────────────────────────────────
        if (request.method === 'OPTIONS') {
            return preflight(env);
        }

        // ── Health check ──────────────────────────────────────────────────────
        if (url.pathname === '/health') {
            return jsonResponse(
                {
                    status: 'ok',
                    worker: 'dispatch-proxy',
                    publicFeed: Boolean(env.NEWSAPI_KEY),
                },
                200,
                env
            );
        }

        // ── Semantic embedding endpoint ───────────────────────────────────────
        if (url.pathname === '/embed' && request.method === 'POST') {
            return handleEmbed(request, env);
        }

        // ── Public cached NewsAPI proxy (uses Worker secret NEWSAPI_KEY) ──────
        if (url.pathname.startsWith('/public/v2/')) {
            if (request.method !== 'GET') {
                return jsonResponse({ error: 'Method not allowed' }, 405, env);
            }
            return handlePublicNews(url, env, ctx);
        }

        // ── Personal user-key NewsAPI proxy (requires X-Api-Key header) ───────
        if (url.pathname.startsWith('/v2/')) {
            if (request.method !== 'GET') {
                return jsonResponse({ error: 'Method not allowed' }, 405, env);
            }
            const apiKey = request.headers.get('X-Api-Key') ?? '';
            if (!apiKey) {
                return jsonResponse(
                    {
                        status: 'error',
                        code: 'apiKeyMissing',
                        message: 'X-Api-Key header is required.',
                    },
                    401,
                    env
                );
            }
            const upstreamUrl = new URL(UPSTREAM + url.pathname + url.search);
            upstreamUrl.searchParams.set('apiKey', apiKey);
            return forwardNewsRequest(upstreamUrl, env);
        }

        return jsonResponse({ error: 'Not found' }, 404, env);
    },
};

// ── Public cached NewsAPI handler ─────────────────────────────────────────────

async function handlePublicNews(url, env, ctx) {
    if (!env.NEWSAPI_KEY) {
        return jsonResponse(
            {
                status: 'error',
                code: 'publicKeyMissing',
                message: 'Public NEWSAPI_KEY secret is not configured on the Worker.',
            },
            503,
            env
        );
    }

    const v2Path = url.pathname.replace(/^\/public/, '');
    const ttlSeconds = PUBLIC_TTL_SECONDS[v2Path];
    if (!ttlSeconds) {
        return jsonResponse({ error: 'Endpoint not available on public feed' }, 404, env);
    }

    const canonicalParams = normalizePublicParams(v2Path, url.searchParams);
    if (!canonicalParams) {
        return jsonResponse(
            {
                status: 'error',
                code: 'parametersMissing',
                message: 'Missing required query parameter.',
            },
            400,
            env
        );
    }

    const cacheKeyPath = `${v2Path}?${canonicalParams.toString()}`;
    const cacheRequest = new Request(`${url.origin}/__public_cache${cacheKeyPath}`);

    // 1. Check in-isolate memory cache (works on both *.workers.dev and custom domains)
    const memEntry = MEMORY_CACHE.get(cacheKeyPath);
    if (memEntry && Date.now() < memEntry.expiresAt) {
        return cachedJsonResponse(memEntry.body, ttlSeconds, 'HIT-MEM', env);
    }

    // 2. Check optional Cloudflare KV cache (global across all edge regions)
    let staleKvBody = null;
    if (env.FEED_CACHE) {
        try {
            const kvVal = await env.FEED_CACHE.get(cacheKeyPath, { type: 'json' });
            if (kvVal && kvVal.body) {
                if (Date.now() < kvVal.expiresAt) {
                    setMemoryCache(cacheKeyPath, kvVal.body, kvVal.expiresAt);
                    return cachedJsonResponse(kvVal.body, ttlSeconds, 'HIT-KV', env);
                }
                staleKvBody = kvVal.body;
            }
        } catch {
            // Fall through to Cache API / upstream
        }
    }

    // 3. Check Cloudflare Cache API (active on custom Worker domains)
    try {
        const edgeHit = await caches.default.match(cacheRequest);
        if (edgeHit) {
            const body = await edgeHit.text();
            setMemoryCache(cacheKeyPath, body, Date.now() + ttlSeconds * 1000);
            return cachedJsonResponse(body, ttlSeconds, 'HIT-EDGE', env);
        }
    } catch {
        // Ignore on *.workers.dev previews
    }

    const staleFallback = memEntry?.body ?? staleKvBody;

    // 4. Honor active rate-limit cooldown so repeated misses serve stale/429 without hammering
    if (await isUpstreamInCooldown(env)) {
        if (staleFallback) {
            return cachedJsonResponse(staleFallback, 300, 'STALE', env);
        }
        return jsonResponse(
            {
                status: 'error',
                code: 'rateLimited',
                message:
                    'Public feed daily rate limit reached — try again later or connect a personal key in Account.',
            },
            429,
            env
        );
    }

    // 5. Coalesce concurrent cold-cache misses per isolate before fetching NewsAPI
    let inflight = INFLIGHT_PUBLIC.get(cacheKeyPath);
    if (!inflight) {
        inflight = fetchAndCachePublicNews({
            v2Path,
            canonicalParams,
            ttlSeconds,
            cacheKeyPath,
            cacheRequest,
            env,
            ctx,
        }).finally(() => {
            INFLIGHT_PUBLIC.delete(cacheKeyPath);
        });
        INFLIGHT_PUBLIC.set(cacheKeyPath, inflight);
    }

    const result = await inflight;
    if (result.ok) {
        return cachedJsonResponse(result.bodyText, ttlSeconds, 'MISS', env);
    }
    if (staleFallback) {
        return cachedJsonResponse(staleFallback, 300, 'STALE', env);
    }
    return jsonResponse(result.errorPayload, result.status, env);
}

async function fetchAndCachePublicNews({
    v2Path,
    canonicalParams,
    ttlSeconds,
    cacheKeyPath,
    cacheRequest,
    env,
    ctx,
}) {
    const upstreamUrl = new URL(UPSTREAM + v2Path);
    canonicalParams.forEach((v, k) => upstreamUrl.searchParams.set(k, v));
    upstreamUrl.searchParams.set('apiKey', env.NEWSAPI_KEY);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

    let upstreamRes;
    try {
        upstreamRes = await fetch(upstreamUrl.toString(), {
            headers: {
                'User-Agent': 'DispatchNews-Proxy/1.0',
                Accept: 'application/json',
            },
            signal: controller.signal,
        });
    } catch (err) {
        const timedOut = err?.name === 'AbortError';
        return {
            ok: false,
            status: timedOut ? 504 : 502,
            errorPayload: {
                status: 'error',
                code: timedOut ? 'upstreamTimeout' : 'upstreamError',
                message: timedOut
                    ? 'Public news source timed out — please try again shortly.'
                    : 'Could not reach the news source — please try again shortly.',
            },
        };
    } finally {
        clearTimeout(timer);
    }

    const bodyText = await upstreamRes.text();
    let parsedBody = null;
    try {
        parsedBody = JSON.parse(bodyText);
    } catch {
        parsedBody = null;
    }

    if (!upstreamRes.ok || parsedBody?.status !== 'ok') {
        const status = upstreamRes.status === 429 ? 429 : (upstreamRes.ok ? 502 : upstreamRes.status);
        const upstreamCode = parsedBody?.code ?? 'publicFeedUnavailable';

        if (status === 429 || upstreamCode === 'rateLimited') {
            await setUpstreamCooldown(env, ctx);
            return {
                ok: false,
                status: 429,
                errorPayload: {
                    status: 'error',
                    code: 'rateLimited',
                    message:
                        'Public feed daily rate limit reached — try again later or connect a personal key in Account.',
                },
            };
        }

        // Never leak server-key details from upstream errors on public routes
        return {
            ok: false,
            status: status >= 500 ? status : 503,
            errorPayload: {
                status: 'error',
                code: 'publicFeedUnavailable',
                message: 'Public feed is temporarily unavailable — please try again shortly.',
            },
        };
    }

    const expiresAt = Date.now() + ttlSeconds * 1000;
    setMemoryCache(cacheKeyPath, bodyText, expiresAt);

    const cacheWriteTasks = [];
    if (env.FEED_CACHE) {
        // Store longer in KV (24h+) so stale fallback remains available during quota spikes
        cacheWriteTasks.push(
            env.FEED_CACHE.put(
                cacheKeyPath,
                JSON.stringify({ body: bodyText, expiresAt }),
                { expirationTtl: Math.max(ttlSeconds * 4, 86400) }
            ).catch(() => {})
        );
    }

    try {
        const edgeRes = new Response(bodyText, {
            status: 200,
            headers: {
                'Content-Type': 'application/json;charset=UTF-8',
                'Cache-Control': `public, max-age=${ttlSeconds}`,
            },
        });
        cacheWriteTasks.push(caches.default.put(cacheRequest, edgeRes).catch(() => {}));
    } catch {
        // Ignore on *.workers.dev
    }

    if (cacheWriteTasks.length && ctx?.waitUntil) {
        ctx.waitUntil(Promise.all(cacheWriteTasks));
    }

    return { ok: true, bodyText };
}

/** Strict parameter allowlist so arbitrary query variations cannot drain quota */
function normalizePublicParams(v2Path, rawParams) {
    const out = new URLSearchParams();
    if (v2Path === '/v2/top-headlines') {
        const category = (rawParams.get('category') ?? '').trim().toLowerCase();
        if (category && !ALLOWED_CATEGORIES.has(category)) return null;
        const pageSize = Math.min(Math.max(Number(rawParams.get('pageSize')) || 30, 1), 40);
        const page = Math.min(Math.max(Number(rawParams.get('page')) || 1, 1), 3);

        out.set('language', 'en');
        if (category) out.set('category', category);
        out.set('pageSize', String(pageSize));
        out.set('page', String(page));
        return out;
    }

    if (v2Path === '/v2/everything') {
        const q = (rawParams.get('q') ?? '').trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 120);
        if (!q) return null;
        const rawSort = rawParams.get('sortBy') || 'relevancy';
        const sortBy = ALLOWED_SORT_BY.has(rawSort) ? rawSort : 'relevancy';
        const pageSize = Math.min(Math.max(Number(rawParams.get('pageSize')) || 20, 1), 20);
        const page = Math.min(Math.max(Number(rawParams.get('page')) || 1, 1), 3);

        out.set('q', q);
        out.set('sortBy', sortBy);
        out.set('language', 'en');
        out.set('pageSize', String(pageSize));
        out.set('page', String(page));
        return out;
    }

    return null;
}

async function isUpstreamInCooldown(env) {
    if (Date.now() < upstreamCooldownUntil) return true;
    if (!env.FEED_CACHE) return false;
    try {
        const data = await env.FEED_CACHE.get(COOLDOWN_KV_KEY, { type: 'json' });
        if (data?.until && Date.now() < data.until) {
            upstreamCooldownUntil = data.until;
            return true;
        }
    } catch {
        // Ignore KV read errors
    }
    return false;
}

async function setUpstreamCooldown(env, ctx) {
    upstreamCooldownUntil = Date.now() + RATE_LIMIT_COOLDOWN_MS;
    if (!env.FEED_CACHE) return;
    const putPromise = env.FEED_CACHE.put(
        COOLDOWN_KV_KEY,
        JSON.stringify({ until: upstreamCooldownUntil }),
        { expirationTtl: Math.ceil(RATE_LIMIT_COOLDOWN_MS / 1000) }
    ).catch(() => {});
    if (ctx?.waitUntil) {
        ctx.waitUntil(putPromise);
    } else {
        await putPromise;
    }
}

function setMemoryCache(key, body, expiresAt) {
    if (MEMORY_CACHE.size >= MAX_MEMORY_ENTRIES) {
        const oldestKey = MEMORY_CACHE.keys().next().value;
        if (oldestKey) MEMORY_CACHE.delete(oldestKey);
    }
    MEMORY_CACHE.set(key, { body, expiresAt });
}

// ── Personal user-key NewsAPI forwarding ──────────────────────────────────────

async function forwardNewsRequest(upstreamUrl, env) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

    let upstreamRes;
    try {
        upstreamRes = await fetch(upstreamUrl.toString(), {
            headers: {
                'User-Agent': 'DispatchNews-Proxy/1.0',
                Accept: 'application/json',
            },
            signal: controller.signal,
        });
    } catch (err) {
        const timedOut = err?.name === 'AbortError';
        return jsonResponse(
            {
                status: 'error',
                code: timedOut ? 'upstreamTimeout' : 'upstreamError',
                message: timedOut
                    ? 'NewsAPI timed out — please try again shortly.'
                    : 'Upstream fetch failed.',
            },
            timedOut ? 504 : 502,
            env
        );
    } finally {
        clearTimeout(timer);
    }

    const headers = new Headers(upstreamRes.headers);
    Object.entries(corsHeaders(env)).forEach(([k, v]) => headers.set(k, v));
    headers.set('Content-Type', 'application/json;charset=UTF-8');
    headers.delete('Set-Cookie');

    return new Response(upstreamRes.body, {
        status: upstreamRes.status,
        headers,
    });
}

// ── Workers AI semantic embeddings ────────────────────────────────────────────

async function handleEmbed(request, env) {
    if (!env.AI) {
        return jsonResponse({ error: 'AI binding not configured' }, 503, env);
    }
    let body;
    try {
        body = await request.json();
    } catch {
        return jsonResponse({ error: 'Invalid JSON body' }, 400, env);
    }
    if (!Array.isArray(body?.texts)) {
        return jsonResponse({ error: '`texts` must be an array' }, 400, env);
    }
    const texts = body.texts
        .slice(0, 25)
        .map((t) => String(t ?? '').trim().slice(0, 512))
        .filter(Boolean);
    if (!texts.length) {
        return jsonResponse({ vectors: [] }, 200, env);
    }
    try {
        const result = await env.AI.run('@cf/baai/bge-small-en-v1.5', { text: texts });
        return jsonResponse({ vectors: result.data }, 200, env);
    } catch (err) {
        return jsonResponse(
            { error: 'AI inference failed', detail: String(err) },
            502,
            env
        );
    }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function jsonResponse(payload, status, env) {
    return new Response(JSON.stringify(payload), {
        status,
        headers: {
            'Content-Type': 'application/json;charset=UTF-8',
            ...corsHeaders(env),
        },
    });
}

function cachedJsonResponse(bodyText, ttlSeconds, cacheStatus, env) {
    return new Response(bodyText, {
        status: 200,
        headers: {
            'Content-Type': 'application/json;charset=UTF-8',
            'Cache-Control': `public, max-age=${Math.min(ttlSeconds, 900)}`,
            'X-Dispatch-Cache': cacheStatus,
            ...corsHeaders(env),
        },
    });
}

function corsHeaders(env) {
    return {
        'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN ?? '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, X-Api-Key',
        'Access-Control-Max-Age': '86400',
    };
}

function preflight(env) {
    return new Response(null, {
        status: 204,
        headers: corsHeaders(env),
    });
}
