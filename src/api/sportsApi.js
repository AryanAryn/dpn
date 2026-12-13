/**
 * TheSportsDB v1 API wrapper.
 * Supports an optional user-supplied v1 key stored in localStorage, falling
 * back to DEFAULT_SPORTS_KEY ("123" or VITE_SPORTSDB_KEY) when unset.
 */

import {
    SPORTS_LS_KEY,
    DEFAULT_SPORTS_KEY,
    LEAGUES as _LEAGUES,
    getSportsBase,
} from '../config.js';

export { _LEAGUES as LEAGUES };

// ─── Simple cache & rate-limit guard ──────────────────────────────────────────
const CACHE_TTL_MS = 5 * 60 * 1000;
const RATE_LIMIT_COOLDOWN_MS = 60 * 1000;
const SPORTS_TIMEOUT_MS = 10_000;

const _cache = new Map();
const _inflight = new Map();
let _rateLimitedUntil = 0;

function parseCooldownMs(res) {
    const raw = Number(res.headers?.get?.('Retry-After'));
    if (Number.isFinite(raw) && raw > 0) {
        return Math.min(Math.max(raw * 1000, 15_000), 300_000);
    }
    return RATE_LIMIT_COOLDOWN_MS;
}

async function fetchWithTimeout(url) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), SPORTS_TIMEOUT_MS);
    try {
        return await fetch(url, { signal: controller.signal });
    } catch (err) {
        if (err?.name === 'AbortError') {
            throw new Error('TheSportsDB request timed out — please try again shortly.');
        }
        throw new Error('Could not reach TheSportsDB — check your connection.');
    } finally {
        clearTimeout(timer);
    }
}

/** Key management — optional user override stored in localStorage */
export function getStoredSportsKey() {
    return localStorage.getItem(SPORTS_LS_KEY) ?? '';
}

export function getEffectiveSportsKey() {
    return getStoredSportsKey() || DEFAULT_SPORTS_KEY;
}

export function hasCustomSportsKey() {
    return Boolean(getStoredSportsKey());
}

export function setStoredSportsKey(key) {
    const trimmed = key.trim();
    if (trimmed) {
        localStorage.setItem(SPORTS_LS_KEY, trimmed);
    } else {
        localStorage.removeItem(SPORTS_LS_KEY);
    }
    _cache.clear();
    _rateLimitedUntil = 0;
}

export function clearStoredSportsKey() {
    localStorage.removeItem(SPORTS_LS_KEY);
    _cache.clear();
    _rateLimitedUntil = 0;
}

/** Validate format and verify a TheSportsDB v1 key against all_sports.php */
export async function validateSportsKey(key) {
    const trimmed = key.trim();
    if (!/^[a-z0-9_-]{1,64}$/i.test(trimmed)) {
        throw new Error('TheSportsDB v1 key may only contain letters, numbers, "-" or "_".');
    }

    const base = getSportsBase(trimmed);
    const res = await fetchWithTimeout(`${base}/all_sports.php`);
    if (res.status === 429) {
        _rateLimitedUntil = Date.now() + parseCooldownMs(res);
        throw new Error('TheSportsDB rate limit reached (HTTP 429) — wait 1 minute and try again.');
    }
    if (!res.ok) {
        throw new Error(`TheSportsDB rejected that key (HTTP ${res.status}).`);
    }

    let data;
    try {
        data = await res.json();
    } catch {
        throw new Error('Unexpected response from TheSportsDB — check your key and try again.');
    }

    if (!data || !Array.isArray(data.sports)) {
        throw new Error('That key did not return valid sports data from TheSportsDB.');
    }
}

async function cachedFetch(url) {
    if (_cache.has(url)) return _cache.get(url);
    if (Date.now() < _rateLimitedUntil) {
        throw new Error('TheSportsDB rate limit active — retrying after 1 minute.');
    }
    if (_inflight.has(url)) return _inflight.get(url);

    const promise = (async () => {
        const res = await fetchWithTimeout(url);
        if (res.status === 429) {
            _rateLimitedUntil = Date.now() + parseCooldownMs(res);
            throw new Error('TheSportsDB rate limit reached (HTTP 429) — wait 1 minute.');
        }
        if (!res.ok) throw new Error(`TheSportsDB error (HTTP ${res.status})`);
        let data;
        try {
            data = await res.json();
        } catch {
            throw new Error('Unexpected response from TheSportsDB.');
        }
        _cache.set(url, data);
        setTimeout(() => _cache.delete(url), CACHE_TTL_MS);
        return data;
    })().finally(() => {
        _inflight.delete(url);
    });

    _inflight.set(url, promise);
    return promise;
}

// ─── API calls ────────────────────────────────────────────────────────────────

/** Fetch recent completed events for a league (free key: 1, premium: up to 20) */
export async function fetchRecentEvents(leagueId) {
    const base = getSportsBase(getEffectiveSportsKey());
    const data = await cachedFetch(`${base}/eventspastleague.php?id=${leagueId}`);
    return (data.events ?? []).filter(Boolean);
}

/** Fetch upcoming events for a league (free key: 1, premium: up to 20) */
export async function fetchNextEvents(leagueId) {
    const base = getSportsBase(getEffectiveSportsKey());
    const data = await cachedFetch(`${base}/eventsnextleague.php?id=${leagueId}`);
    return (data.events ?? []).filter(Boolean);
}

/**
 * Text-search events by title (spaces normalised to "_" per TheSportsDB docs).
 * Returns [] rather than throwing on no-match responses.
 */
export async function searchEvents(query) {
    const normalized = query?.trim().replace(/\s+/g, '_');
    if (!normalized) return [];
    const base = getSportsBase(getEffectiveSportsKey());
    const data = await cachedFetch(
        `${base}/searchevents.php?e=${encodeURIComponent(normalized)}`
    );
    return (data.event ?? []).filter(Boolean);
}
