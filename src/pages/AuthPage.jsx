import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
    getStoredKey,
    setStoredKey,
    clearStoredKey,
    validateNewsKey,
    markSetupDone,
} from '../api/newsApi';
import {
    getStoredSportsKey,
    setStoredSportsKey,
    clearStoredSportsKey,
    validateSportsKey,
} from '../api/sportsApi';
import { DEFAULT_SPORTS_KEY, SITE_NAME } from '../config.js';
import { Masthead } from '../components/Masthead';
import { Footer } from '../components/Footer';

export function AuthPage({ onSave, onSkip }) {
    const [key, setKey] = useState(() => getStoredKey());
    const [sportsKey, setSportsKey] = useState(() => getStoredSportsKey());
    const [error, setError] = useState('');
    const [testing, setTesting] = useState(false);
    const navigate = useNavigate();

    useEffect(() => {
        document.title = `Setup — ${SITE_NAME}`;
    }, []);

    const handleNavigate = useCallback((slug) => {
        if (slug === 'home') {
            markSetupDone();
            onSkip?.();
            navigate('/');
        } else {
            navigate(`/${slug}`);
        }
        window.scrollTo(0, 0);
    }, [navigate, onSkip]);

    const handleSearch = useCallback((q) => {
        navigate(`/search?q=${encodeURIComponent(q)}`);
        window.scrollTo(0, 0);
    }, [navigate]);

    function handleSkip() {
        markSetupDone();
        onSkip?.();
        navigate('/', { replace: true });
    }

    async function handleSubmit(e) {
        e.preventDefault();
        const trimmed = key.trim();
        const trimmedSports = sportsKey.trim();

        setTesting(true);
        setError('');
        try {
            if (trimmed) {
                await validateNewsKey(trimmed);
            }
            if (trimmedSports) {
                await validateSportsKey(trimmedSports);
            }
        } catch (err) {
            setError(
                err.message ?? 'Could not validate keys — check them and try again.'
            );
            setTesting(false);
            return;
        }

        setTesting(false);
        if (trimmed) {
            setStoredKey(trimmed);
        } else {
            clearStoredKey();
        }
        if (trimmedSports) {
            setStoredSportsKey(trimmedSports);
        } else {
            clearStoredSportsKey();
        }
        markSetupDone();
        onSave?.();
        navigate('/', { replace: true });
    }

    return (
        <>
            <Masthead
                activeSlug=""
                onNavigate={handleNavigate}
                onSearch={handleSearch}
            />

            <main className="content-wrapper">
                <div className="auth-page">
                    <div className="auth-header">
                        <h1 className="auth-title">Welcome to {SITE_NAME}</h1>
                        <p className="auth-subtitle">
                            Connect optional personal API keys below for dedicated rate limits, or
                            skip straight to the shared public edition.
                        </p>
                    </div>

                    <section className="auth-card" aria-labelledby="setup-credentials-heading">
                        <div className="auth-card-head">
                            <h2 className="auth-card-title" id="setup-credentials-heading">
                                API credentials
                            </h2>
                        </div>

                        <p className="auth-desc">
                            Both keys are optional. Anything you enter stays exclusively in your
                            browser&apos;s <code>localStorage</code> and is never stored on our
                            servers.
                        </p>

                        <form onSubmit={handleSubmit} className="auth-form">
                            <div className="auth-field">
                                <div className="auth-field-head">
                                    <label htmlFor="newsapi-key" className="auth-field-label">
                                        § 1 — NewsAPI key
                                    </label>
                                    <span className="auth-field-badge auth-field-badge--optional">
                                        Optional
                                    </span>
                                </div>
                                <p className="auth-field-help">
                                    Leave blank to browse using the site&apos;s cached public feed,
                                    or enter a personal key from{' '}
                                    <a
                                        href="https://newsapi.org/register"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        newsapi.org/register
                                    </a>{' '}
                                    for your own quota.
                                </p>
                                <input
                                    id="newsapi-key"
                                    className="auth-field-input"
                                    type="text"
                                    value={key}
                                    onChange={(e) => setKey(e.target.value)}
                                    placeholder="Optional — leave blank for shared public feed…"
                                    autoFocus
                                    spellCheck={false}
                                />
                            </div>

                            <div className="auth-field">
                                <div className="auth-field-head">
                                    <label htmlFor="sportsdb-key" className="auth-field-label">
                                        § 2 — TheSportsDB API key
                                    </label>
                                    <span className="auth-field-badge auth-field-badge--optional">
                                        Optional
                                    </span>
                                </div>
                                <p className="auth-field-help">
                                    Powers live sports scores and fixtures via the v1 API. Leave
                                    blank to use the free key (<code>{DEFAULT_SPORTS_KEY}</code> —
                                    1 event per league/search, 30 req/min), or enter your premium v1
                                    key from{' '}
                                    <a
                                        href="https://www.thesportsdb.com/documentation"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        thesportsdb.com/documentation
                                    </a>{' '}
                                    for higher limits.
                                </p>
                                <input
                                    id="sportsdb-key"
                                    className="auth-field-input"
                                    type="text"
                                    value={sportsKey}
                                    onChange={(e) => setSportsKey(e.target.value)}
                                    placeholder={`Optional — defaults to free key (${DEFAULT_SPORTS_KEY})`}
                                    spellCheck={false}
                                />
                            </div>

                            {error && <div className="auth-error">{error}</div>}

                            <div className="auth-actions">
                                <button type="submit" className="auth-submit" disabled={testing}>
                                    {testing ? 'Checking keys…' : 'Save & open feed'}
                                </button>
                                <button
                                    type="button"
                                    className="auth-skip"
                                    onClick={handleSkip}
                                    disabled={testing}
                                    aria-label="Skip setup and browse public feed"
                                >
                                    Skip
                                </button>
                            </div>
                        </form>
                    </section>

                    <p className="auth-hint">
                        You can always add, update, or remove your API keys later in{' '}
                        <Link to="/account">Account settings</Link>.
                    </p>
                </div>
            </main>

            <Footer />
        </>
    );
}
