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
    if (env.FEED_CACHE) {
        try {
            const kvVal = await env.FEED_CACHE.get(cacheKeyPath, { type: 'json' });
            if (kvVal && kvVal.body) {
                if (Date.now() < kvVal.expiresAt) {
                    setMemoryCache(cacheKeyPath, kvVal.body, kvVal.expiresAt);
                    return cachedJsonResponse(kvVal.body, ttlSeconds, 'HIT-KV', env);
                }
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

    // 4. Fetch fresh from NewsAPI using secret env.NEWSAPI_KEY
    const upstreamUrl = new URL(UPSTREAM + v2Path);
    canonicalParams.forEach((v, k) => upstreamUrl.searchParams.set(k, v));
    upstreamUrl.searchParams.set('apiKey', env.NEWSAPI_KEY);

    let upstreamRes;
    try {
        upstreamRes = await fetch(upstreamUrl.toString(), {
            headers: {
                'User-Agent': 'DispatchNews-Proxy/1.0',
                Accept: 'application/json',
            },
        });
    } catch (err) {
        if (memEntry?.body) {
            return cachedJsonResponse(memEntry.body, 300, 'STALE', env);
        }
        return jsonResponse(
            { error: 'Upstream fetch failed', detail: String(err) },
            502,
            env
        );
    }

    const bodyText = await upstreamRes.text();
    let parsedBody = null;
    try {
        parsedBody = JSON.parse(bodyText);
    } catch {
        parsedBody = null;
    }

    // If NewsAPI rate-limits/errors and we have stale cached data, serve stale gracefully
    if (!upstreamRes.ok || parsedBody?.status !== 'ok') {
        const stale = memEntry?.body ?? (await getStaleKv(env, cacheKeyPath));
        if (stale) {
            return cachedJsonResponse(stale, 300, 'STALE', env);
        }
        return new Response(bodyText, {
            status: upstreamRes.ok ? 502 : upstreamRes.status,
            headers: {
                'Content-Type': 'application/json;charset=UTF-8',
                ...corsHeaders(env),
            },
        });
    }

    const expiresAt = Date.now() + ttlSeconds * 1000;
    setMemoryCache(cacheKeyPath, bodyText, expiresAt);

    const cacheWriteTasks = [];

    if (env.FEED_CACHE) {
        // Store slightly longer in KV (24h) so stale fallback remains available during quota spikes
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

    return cachedJsonResponse(bodyText, ttlSeconds, 'MISS', env);
}

/** Strict parameter allowlist so arbitrary query variations cannot drain quota */
function normalizePublicParams(v2Path, rawParams) {
    const out = new URLSearchParams();
    if (v2Path === '/v2/top-headlines') {
        const language = rawParams.get('language') || 'en';
        const category = rawParams.get('category');
        const pageSize = Math.min(Math.max(Number(rawParams.get('pageSize')) || 30, 1), 40);
        const page = Math.min(Math.max(Number(rawParams.get('page')) || 1, 1), 3);

        out.set('language', language);
        if (category) out.set('category', category);
        out.set('pageSize', String(pageSize));
        out.set('page', String(page));
        return out;
    }

    if (v2Path === '/v2/everything') {
        const q = (rawParams.get('q') ?? '').trim().slice(0, 120);
        if (!q) return null;
        const sortBy = rawParams.get('sortBy') || 'relevancy';
        const language = rawParams.get('language') || 'en';
        const pageSize = Math.min(Math.max(Number(rawParams.get('pageSize')) || 20, 1), 20);
        const page = Math.min(Math.max(Number(rawParams.get('page')) || 1, 1), 3);

        out.set('q', q);
        out.set('sortBy', sortBy);
        out.set('language', language);
        out.set('pageSize', String(pageSize));
        out.set('page', String(page));
        return out;
    }

    return null;
}

function setMemoryCache(key, body, expiresAt) {
    if (MEMORY_CACHE.size >= MAX_MEMORY_ENTRIES) {
        const oldestKey = MEMORY_CACHE.keys().next().value;
        if (oldestKey) MEMORY_CACHE.delete(oldestKey);
    }
    MEMORY_CACHE.set(key, { body, expiresAt });
}

async function getStaleKv(env, key) {
    if (!env.FEED_CACHE) return null;
    try {
        const val = await env.FEED_CACHE.get(key, { type: 'json' });
        return val?.body ?? null;
    } catch {
        return null;
    }
}

// ── Personal user-key NewsAPI forwarding ──────────────────────────────────────

async function forwardNewsRequest(upstreamUrl, env) {
    let upstreamRes;
    try {
        upstreamRes = await fetch(upstreamUrl.toString(), {
            headers: {
                'User-Agent': 'DispatchNews-Proxy/1.0',
                Accept: 'application/json',
            },
        });
    } catch (err) {
        return jsonResponse(
            { error: 'Upstream fetch failed', detail: String(err) },
            502,
            env
        );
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
    const texts = (body.texts ?? []).slice(0, 25);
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
