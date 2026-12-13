import { useState, useCallback, useEffect } from 'react';
import {
    BrowserRouter,
    Routes,
    Route,
    Navigate,
    Link,
    useNavigate,
    useLocation,
    useSearchParams,
} from 'react-router-dom';
import { PersonalizationProvider, usePersonalization } from './context/PersonalizationContext';
import { useNews } from './hooks/useNews';
import { clearStoredKey, hasApiKey, hasCompletedSetup } from './api/newsApi';
import { NAV_SECTIONS, SITE_NAME, SITE_URL } from './config.js';
import { Masthead } from './components/Masthead';
import { Footer } from './components/Footer';
import { Ticker } from './components/Ticker';
import { ArticleModal } from './components/ArticleModal';
import { HomePage } from './pages/HomePage';
import { CategoryPage } from './pages/CategoryPage';
import { SearchPage } from './pages/SearchPage';
import { AuthPage } from './pages/AuthPage';
import { AccountPage } from './pages/AccountPage';
import { AboutPage } from './pages/AboutPage';
import { PrivacyPolicyPage } from './pages/PrivacyPolicyPage';
import { TermsPage } from './pages/TermsPage';
import { ContactPage } from './pages/ContactPage';

// ─── Legacy hash-route redirect (preserves old /#/path bookmarks) ─────────────
function LegacyHashRedirect() {
    const location = useLocation();
    const navigate = useNavigate();

    useEffect(() => {
        if (location.hash.startsWith('#/')) {
            navigate(location.hash.slice(1), { replace: true });
        }
    }, [location.hash, navigate]);

    return null;
}

// ─── Sync <link rel="canonical"> & scroll position on route change ────────────
function RouteSync() {
    const location = useLocation();

    useEffect(() => {
        const link = document.querySelector('link[rel="canonical"]');
        if (link) {
            const cleanPath =
                location.pathname === '/' ? '/' : location.pathname.replace(/\/+$/, '');
            link.setAttribute('href', `${SITE_URL}${cleanPath}`);
        }
        window.scrollTo(0, 0);
    }, [location.pathname]);

    return null;
}

// ─── Inner app — reads route, renders the right page ─────────────────────────
function AppInner({ onRetry }) {
    const navigate = useNavigate();
    const location = useLocation();
    const [searchParams] = useSearchParams();
    const { trackRead } = usePersonalization();
    const [openArticle, setOpenArticle] = useState(null);

    const rawSlug = location.pathname.replace(/^\/+|\/+$/g, '') || 'home';
    const isSearch = rawSlug === 'search';
    const navEntry = NAV_SECTIONS.find(s => s.slug === rawSlug);
    const apiSection = isSearch ? 'search' : (navEntry?.apiKey ?? 'home');
    const activeSlug = isSearch ? 'search' : (navEntry?.slug ?? 'home');
    const searchQuery = isSearch ? (searchParams.get('q') ?? '') : '';

    const { articles, loading, error, errorMeta } = useNews({
        section: apiSection,
        query: searchQuery,
    });

    // ── Per-page <title> ──────────────────────────────────────────────────────
    useEffect(() => {
        if (isSearch) {
            document.title = searchQuery
                ? `Search: ${searchQuery} — ${SITE_NAME}`
                : `Search — ${SITE_NAME}`;
        } else if (activeSlug === 'home') {
            document.title = SITE_NAME;
        } else {
            const label = navEntry?.label ?? activeSlug;
            document.title = `${label} — ${SITE_NAME}`;
        }
    }, [activeSlug, isSearch, searchQuery, navEntry]);

    const handleNavigate = useCallback((slug) => {
        navigate(slug === 'home' ? '/' : `/${slug}`);
        window.scrollTo(0, 0);
    }, [navigate]);

    const handleSearch = useCallback((q) => {
        navigate(`/search?q=${encodeURIComponent(q)}`);
        window.scrollTo(0, 0);
    }, [navigate]);

    const handleOpen = useCallback((article) => {
        trackRead(article);
        setOpenArticle(article);
    }, [trackRead]);

    const handleClose = useCallback(() => setOpenArticle(null), []);

    function handleUsePublicFeed() {
        clearStoredKey();
        onRetry?.();
    }

    function renderPage() {
        if (loading) return <div className="spinner">Fetching stories…</div>;
        if (error) {
            const usingPersonalKey = errorMeta?.isPersonalKey ?? hasApiKey();
            const isRateLimit = Boolean(errorMeta?.isRateLimit);
            const isAuthError = Boolean(errorMeta?.isAuthError);
            const kicker = isRateLimit
                ? 'Rate limit reached'
                : usingPersonalKey
                    ? 'Feed error'
                    : 'Public feed unavailable';
            const title = isRateLimit
                ? usingPersonalKey
                    ? 'Personal API limit reached'
                    : 'Public feed limit reached'
                : isAuthError && usingPersonalKey
                    ? 'Personal NewsAPI key rejected'
                    : usingPersonalKey
                        ? 'Personal feed failed'
                        : 'Public feed failed';
            const desc = isRateLimit && usingPersonalKey
                ? 'Your key hit its NewsAPI quota. Switch to the public feed or wait to retry.'
                : isRateLimit
                    ? 'The shared feed hit its upstream quota. Wait to retry or connect a personal key.'
                    : isAuthError && usingPersonalKey
                        ? 'Update your key in Account or switch back to the shared public feed.'
                        : usingPersonalKey
                            ? 'Check your NewsAPI key in Account or switch back to the public feed.'
                            : 'Stories could not be loaded right now. Try again or add a personal key.';
            const showDetail =
                error && !error.toLowerCase().startsWith('public feed failed');
            return (
                <section className="error-state" role="alert">
                    <span className="error-state-kicker">{kicker}</span>
                    <h2 className="error-state-title">{title}</h2>
                    <p className="error-state-desc">{desc}</p>
                    {showDetail && <p className="error-state-detail">{error}</p>}
                    <div className="error-state-actions">
                        <button
                            type="button"
                            className="error-state-retry"
                            onClick={onRetry}
                        >
                            Try again
                        </button>
                        {usingPersonalKey && (
                            <button
                                type="button"
                                className="error-state-fallback"
                                onClick={handleUsePublicFeed}
                            >
                                Use public feed
                            </button>
                        )}
                        <Link to="/account" className="error-state-link">
                            Open Account settings →
                        </Link>
                    </div>
                </section>
            );
        }
        if (isSearch) return <SearchPage query={searchQuery} articles={articles} onOpen={handleOpen} />;
        if (activeSlug === 'home') return <HomePage articles={articles} onOpen={handleOpen} />;
        return <CategoryPage section={apiSection} articles={articles} onOpen={handleOpen} />;
    }

    return (
        <>
            <Masthead
                activeSlug={activeSlug}
                onNavigate={handleNavigate}
                onSearch={handleSearch}
            />

            {!loading && !error && activeSlug === 'home' && (
                <Ticker articles={articles} />
            )}

            <main className="content-wrapper">{renderPage()}</main>

            <Footer />

            <ArticleModal article={openArticle} onClose={handleClose} />
        </>
    );
}

const CRAWLER_UA_RE = new RegExp(
    [
        'googlebot',
        'adsbot-google',
        'mediapartners-google',
        'google-inspectiontool',
        'googleother',
        'storebot-google',
        'bingbot',
        'slurp',
        'duckduckbot',
        'baiduspider',
        'yandex',
        'facebookexternalhit',
        'twitterbot',
        'linkedinbot',
    ].join('|'),
    'i'
);

function isSearchCrawler() {
    return typeof navigator !== 'undefined' && CRAWLER_UA_RE.test(navigator.userAgent);
}

// ─── Root ─────────────────────────────────────────────────────────────────────
export default function App() {
    const [keyVersion, setKeyVersion] = useState(0);
    const [setupDone, setSetupDone] = useState(hasCompletedSetup);
    const bumpKeyVersion = useCallback(() => setKeyVersion((v) => v + 1), []);
    const handleSetupComplete = useCallback(() => {
        setSetupDone(true);
        setKeyVersion((v) => v + 1);
    }, []);

    const shouldShowInitialSetup = !setupDone && !isSearchCrawler();

    return (
        <BrowserRouter>
            <LegacyHashRedirect />
            <RouteSync />
            <PersonalizationProvider>
                <Routes>
                    <Route path="/about" element={<AboutPage />} />
                    <Route path="/privacy" element={<PrivacyPolicyPage />} />
                    <Route path="/terms" element={<TermsPage />} />
                    <Route path="/contact" element={<ContactPage />} />
                    <Route
                        path="/auth"
                        element={
                            <AuthPage
                                onSave={handleSetupComplete}
                                onSkip={handleSetupComplete}
                            />
                        }
                    />
                    <Route
                        path="/account"
                        element={<AccountPage onKeyChange={bumpKeyVersion} />}
                    />
                    <Route
                        path="/"
                        element={
                            shouldShowInitialSetup
                                ? <Navigate to="/auth" replace />
                                : <AppInner key={keyVersion} onRetry={bumpKeyVersion} />
                        }
                    />
                    <Route
                        path="/*"
                        element={<AppInner key={keyVersion} onRetry={bumpKeyVersion} />}
                    />
                </Routes>
            </PersonalizationProvider>
        </BrowserRouter>
    );
}
