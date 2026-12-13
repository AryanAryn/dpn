import {
    NEWS_LS_KEY,
    SPORTS_LS_KEY,
    SETUP_SEEN_LS_KEY,
    NEWS_BASE,
    NEWS_PUBLIC_BASE,
    PROXY_URL,
    EMBED_VEC_LS_KEY,
} from '../config.js';

// Simple in-memory cache and in-flight dedup map keyed by full URL
const cache = new Map();
const inflight = new Map();
const NEWS_TIMEOUT_MS = 12_000;

export class NewsApiError extends Error {
    constructor(message, { status = 0, code = '', isPersonalKey = false } = {}) {
        super(message);
        this.name = 'NewsApiError';
        this.status = status;
        this.code = code;
        this.isPersonalKey = isPersonalKey;
        this.isRateLimit = status === 429 || code === 'rateLimited';
        this.isAuthError =
            status === 401 ||
            code === 'apiKeyInvalid' ||
            code === 'apiKeyDisabled' ||
            code === 'apiKeyMissing';
    }
}

function formatApiError({ status, code, message, isPersonalKey }) {
    if (status === 429 || code === 'rateLimited') {
        return isPersonalKey
            ? 'Your personal NewsAPI key reached its rate limit — switch to the public feed or wait before retrying.'
            : 'Public feed rate limit reached — please try again shortly or connect a personal key.';
    }
    if (status === 401 || code === 'apiKeyInvalid' || code === 'apiKeyDisabled') {
        return 'Your personal NewsAPI key was rejected or disabled — check it in Account or switch back to the public feed.';
    }
    if (code === 'apiKeyExhausted') {
        return 'Your personal NewsAPI key has exhausted its allowed requests — try switching back to the public feed.';
    }
    if (status === 426 || code === 'upgradeRequired' || code === 'maximumResultsReached') {
        return message || 'NewsAPI plan limit reached for this query.';
    }
    if (!isPersonalKey) {
        return message || `Public feed failed (HTTP ${status || 'error'}).`;
    }
    return message || `Could not load stories (HTTP ${status || 'error'}).`;
}

async function fetchWithTimeout(url, options) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), NEWS_TIMEOUT_MS);
    try {
        return await fetch(url, { ...options, signal: controller.signal });
    } catch (err) {
        if (err?.name === 'AbortError') {
            throw new Error('Request timed out — please check your connection and try again.');
        }
        throw new Error('Unable to connect — check your internet connection and try again.');
    } finally {
        clearTimeout(timer);
    }
}

/** Key management — optional user override stored in localStorage */
export function getStoredKey() {
    return localStorage.getItem(NEWS_LS_KEY) ?? '';
}

export function setStoredKey(key) {
    const trimmed = key.trim();
    if (trimmed) {
        localStorage.setItem(NEWS_LS_KEY, trimmed);
    } else {
        localStorage.removeItem(NEWS_LS_KEY);
    }
    localStorage.setItem(SETUP_SEEN_LS_KEY, '1');
    cache.clear();
    inflight.clear();
}

export function clearStoredKey() {
    localStorage.removeItem(NEWS_LS_KEY);
    localStorage.setItem(SETUP_SEEN_LS_KEY, '1');
    cache.clear();
    inflight.clear();
}

export function hasApiKey() {
    return Boolean(getStoredKey());
}

/** First-visit setup helpers — tracks whether user configured keys or skipped */
export function hasCompletedSetup() {
    return Boolean(
        localStorage.getItem(SETUP_SEEN_LS_KEY) ||
        localStorage.getItem(NEWS_LS_KEY) ||
        localStorage.getItem(SPORTS_LS_KEY)
    );
}

export function markSetupDone() {
    localStorage.setItem(SETUP_SEEN_LS_KEY, '1');
}

/** Validate format and verify a personal NewsAPI key live when proxy/dev is available */
export async function validateNewsKey(key) {
    const trimmed = key.trim();
    if (!/^[0-9a-f]{32}$/i.test(trimmed)) {
        throw new Error(
            'That does not look like a valid NewsAPI key (32-character hex string).'
        );
    }

    const canValidateLive =
        import.meta.env.DEV || Boolean(import.meta.env.VITE_PROXY_URL);
    if (!canValidateLive) return;

    const res = await fetchWithTimeout(
        `${NEWS_BASE}/top-headlines?language=en&pageSize=1`,
        { headers: { 'X-Api-Key': trimmed } }
    );
    let data;
    try {
        data = await res.json();
    } catch {
        throw new NewsApiError('Unexpected response — proxy may not be reachable.', {
            status: res.status,
            isPersonalKey: true,
        });
    }
    if (!res.ok || data.status !== 'ok') {
        const msg = formatApiError({
            status: res.status,
            code: data?.code ?? '',
            message: data?.message,
            isPersonalKey: true,
        });
        throw new NewsApiError(msg, {
            status: res.status,
            code: data?.code ?? '',
            isPersonalKey: true,
        });
    }
}

function buildUrl(path, params) {
    const base = hasApiKey() ? NEWS_BASE : NEWS_PUBLIC_BASE;
    const url = new URL(base + path, window.location.origin);
    Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
    });
    return url.toString();
}

async function request(url) {
    const userKey = getStoredKey();
    const isPersonalKey = Boolean(userKey);
    if (!import.meta.env.DEV && !PROXY_URL) {
        throw new NewsApiError(
            isPersonalKey
                ? 'News proxy service could not be reached.'
                : 'Public feed failed — stories are unavailable right now.',
            { status: 503, code: 'proxyUnconfigured', isPersonalKey }
        );
    }
    let res;
    try {
        res = await fetchWithTimeout(
            url,
            userKey ? { headers: { 'X-Api-Key': userKey } } : undefined
        );
    } catch (err) {
        throw new NewsApiError(err.message, {
            status: 0,
            code: 'networkError',
            isPersonalKey,
        });
    }

    let data;
    try {
        data = await res.json();
    } catch {
        throw new NewsApiError(
            formatApiError({ status: res.status, isPersonalKey }),
            { status: res.status, isPersonalKey }
        );
    }
    if (!res.ok || data.status !== 'ok') {
        const code = data?.code ?? '';
        throw new NewsApiError(
            formatApiError({ status: res.status, code, message: data?.message, isPersonalKey }),
            { status: res.status, code, isPersonalKey }
        );
    }
    const seen = new Set();
    return (data.articles ?? []).filter((a) => {
        if (!a?.title || a.title === '[Removed]' || !a.url) return false;
        if (seen.has(a.url)) return false;
        seen.add(a.url);
        return true;
    });
}

async function cachedFetch(url) {
    if (cache.has(url)) return cache.get(url);
    if (inflight.has(url)) return inflight.get(url);

    const promise = request(url)
        .then((articles) => {
            cache.set(url, articles);
            // Expire cache after 5 minutes
            setTimeout(() => cache.delete(url), 5 * 60 * 1000);
            return articles;
        })
        .finally(() => {
            inflight.delete(url);
        });

    inflight.set(url, promise);
    return promise;
}

export async function fetchTopHeadlines(page = 1) {
    const url = buildUrl('/top-headlines', { language: 'en', pageSize: 40, page });
    return cachedFetch(url);
}

export async function fetchCategory(category, page = 1) {
    const url = buildUrl('/top-headlines', {
        category,
        language: 'en',
        pageSize: 30,
        page,
    });
    return cachedFetch(url);
}

export async function fetchSearch(query, page = 1) {
    const url = buildUrl('/everything', {
        q: query,
        sortBy: 'relevancy',
        pageSize: 20,
        page,
        language: 'en',
    });
    return cachedFetch(url);
}

// ── Semantic embedding cache (localStorage) ─────────────────────────────────

const EMBED_BASE = import.meta.env.DEV
    ? null // CF AI not available locally; dev falls back to TF-IDF
    : (PROXY_URL || null);

const EMBED_MAX_CACHED = 300; // max article vectors to keep in localStorage

function loadEmbedCache() {
    try { return JSON.parse(localStorage.getItem(EMBED_VEC_LS_KEY) ?? '{}'); }
    catch { return {}; }
}

function saveEmbedCache(embedCache) {
    const entries = Object.entries(embedCache);
    // Keep only the most recent N entries to avoid unbounded localStorage growth
    const trimmed = entries.length > EMBED_MAX_CACHED
        ? Object.fromEntries(entries.slice(entries.length - EMBED_MAX_CACHED))
        : Object.fromEntries(entries);
    try { localStorage.setItem(EMBED_VEC_LS_KEY, JSON.stringify(trimmed)); }
    catch { /* storage quota exceeded — skip silently */ }
}

/**
 * Fetch embedding vectors for articles not already in the local cache.
 * Fires against POST /embed on the CF Worker.
 * Returns the full url→vector map (cached + newly fetched).
 * Silently returns the cached-only map when the Worker URL isn't configured (dev).
 */
export async function fetchEmbeddings(articles) {
    const embedCache = loadEmbedCache();
    if (!EMBED_BASE) return embedCache;

    const uncached = articles.filter(a => a.url && !embedCache[a.url]);
    if (!uncached.length) return embedCache;

    // Process in batches of 25 (safe CF AI limit per call)
    for (let i = 0; i < uncached.length; i += 25) {
        const batch = uncached.slice(i, i + 25);
        try {
            const texts = batch.map(a =>
                `${a.title ?? ''} ${a.description ?? ''}`.slice(0, 512).trim()
            );
            const res = await fetch(`${EMBED_BASE}/embed`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ texts }),
            });
            if (!res.ok) continue;
            const { vectors } = await res.json();
            batch.forEach((a, idx) => {
                if (vectors?.[idx]) embedCache[a.url] = vectors[idx];
            });
        } catch { /* network failure — skip batch, degrade gracefully */ }
    }

    saveEmbedCache(embedCache);
    return embedCache;
}
