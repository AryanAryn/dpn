// ─── App-wide configuration constants ────────────────────────────────────────

// ── Site identity — update these when forking ────────────────────────────────
/** Canonical site origin (used for sitemap / route metadata) */
export const SITE_URL = 'https://news.aryanaryn.me';
export const SITE_NAME = 'The Dispatch';
export const SITE_OWNER = 'Aryan';
/** GitHub repository URL */
export const GITHUB_REPO = 'https://github.com/AryanAryn/dpn';
/** GitHub profile URL */
export const GITHUB_PROFILE = 'https://github.com/AryanAryn';
/** Contact email address */
export const CONTACT_EMAIL = 'mr.aryan.aoa@gmail.com';

// ── Google AdSense ───────────────────────────────────────────────────────────
export const ADSENSE_PUB_ID = 'ca-pub-4943024009014829';

// ── NewsAPI ──────────────────────────────────────────────────────────────────
/** localStorage key where the user's NewsAPI key is stored */
export const NEWS_LS_KEY = 'dispatch_newsapi_key';

/** localStorage key where the user's optional TheSportsDB key is stored */
export const SPORTS_LS_KEY = 'dispatch_sportsdb_key';

/** localStorage key tracking whether first-visit setup was completed or skipped */
export const SETUP_SEEN_LS_KEY = 'dispatch_setup_done';

/** localStorage key where recently read article history is stored */
export const HISTORY_LS_KEY = 'dispatch_history';

/** localStorage key where feed recommendation profile history is stored */
export const PROFILE_LS_KEY = 'dispatch_profile';

/** localStorage key where suppressed recommendation terms are stored */
export const SUPPRESSED_LS_KEY = 'dispatch_suppressed';

/** localStorage key where article embedding vectors are cached */
export const EMBED_VEC_LS_KEY = 'dispatch_embed_vec';

/** Cloudflare Worker URL with any trailing slashes stripped */
export const PROXY_URL = (import.meta.env.VITE_PROXY_URL ?? '').replace(/\/+$/, '');

/**
 * NewsAPI base URL for personal user-supplied keys.
 * Dev:  Vite's dev-server proxy forwards /newsapi → newsapi.org (no CORS).
 * Prod: Cloudflare Worker CORS proxy URL supplied via VITE_PROXY_URL.
 */
export const NEWS_BASE = import.meta.env.DEV
    ? '/newsapi/v2'
    : `${PROXY_URL}/v2`;

/**
 * NewsAPI base URL for the default public feed (when user has not set a key).
 * Dev:  Vite's dev-server proxy forwards /public-newsapi → newsapi.org using local .env NEWSAPI_KEY.
 * Prod: Cloudflare Worker edge-cached /public/v2 endpoint using Worker secret NEWSAPI_KEY.
 */
export const NEWS_PUBLIC_BASE = import.meta.env.DEV
    ? '/public-newsapi/v2'
    : `${PROXY_URL}/public/v2`;

// ── TheSportsDB ──────────────────────────────────────────────────────────────
/** Default API key — env override if provided, otherwise free public key "123" */
export const DEFAULT_SPORTS_KEY = import.meta.env.VITE_SPORTSDB_KEY || '123';

/** Kept for compatibility; prefer getStoredSportsKey() / getSportsBase() */
export const SPORTS_KEY = DEFAULT_SPORTS_KEY;

/**
 * Build TheSportsDB base URL for a given API key.
 * Dev:  Vite proxy forwards /sportsdb → thesportsdb.com (no CORS).
 * Prod: Call TheSportsDB directly — its endpoint is CORS-open for v1 keys.
 */
export function getSportsBase(key = DEFAULT_SPORTS_KEY) {
    const resolved = (key || DEFAULT_SPORTS_KEY).trim();
    const encoded = encodeURIComponent(resolved);
    return import.meta.env.DEV
        ? `/sportsdb/api/v1/json/${encoded}`
        : `https://www.thesportsdb.com/api/v1/json/${encoded}`;
}

export const SPORTS_BASE = getSportsBase(DEFAULT_SPORTS_KEY);

/** Well-known league IDs tracked in the scores band */
export const LEAGUES = [
    { id: 4328, name: 'Premier League', sport: 'soccer' },
    { id: 4480, name: 'Champions League', sport: 'soccer' },
    { id: 4387, name: 'NBA', sport: 'basketball' },
    { id: 4391, name: 'NFL', sport: 'football' },
    { id: 4424, name: 'MLB', sport: 'baseball' },
];

/**
 * Navigation sections — maps URL slug → display label → NewsAPI category key.
 * URL:  news.aryanaryn.me/technology
 * slug: 'technology'  label: 'Technology'  apiKey: 'technology'
 * 'world' maps to NewsAPI 'general'; 'culture' maps to 'entertainment'.
 */
export const NAV_SECTIONS = [
    { slug: 'home', label: 'Home', apiKey: 'home' },
    { slug: 'world', label: 'World', apiKey: 'general' },
    { slug: 'business', label: 'Business', apiKey: 'business' },
    { slug: 'technology', label: 'Technology', apiKey: 'technology' },
    { slug: 'science', label: 'Science', apiKey: 'science' },
    { slug: 'health', label: 'Health', apiKey: 'health' },
    { slug: 'sports', label: 'Sports', apiKey: 'sports' },
    { slug: 'culture', label: 'Culture', apiKey: 'entertainment' },
];
