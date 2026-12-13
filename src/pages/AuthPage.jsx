import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { setStoredKey } from '../api/newsApi';
import {
    getStoredSportsKey,
    setStoredSportsKey,
    clearStoredSportsKey,
    validateSportsKey,
} from '../api/sportsApi';
import { NEWS_BASE, DEFAULT_SPORTS_KEY, SITE_NAME } from '../config.js';

export function AuthPage({ onSave }) {
    const [key, setKey] = useState('');
    const [sportsKey, setSportsKey] = useState(() => getStoredSportsKey());
    const [error, setError] = useState('');
    const [testing, setTesting] = useState(false);
    const navigate = useNavigate();

    useEffect(() => {
        document.title = `Setup — ${SITE_NAME}`;
    }, []);

    async function handleSubmit(e) {
        e.preventDefault();
        const trimmed = key.trim();
        const trimmedSports = sportsKey.trim();

        if (!trimmed) {
            setError('Please enter your NewsAPI key.');
            return;
        }
        if (!/^[0-9a-f]{32}$/i.test(trimmed)) {
            setError(
                'That does not look like a valid NewsAPI key (32-character hex string).'
            );
            return;
        }

        const canValidateLive =
            import.meta.env.DEV || Boolean(import.meta.env.VITE_PROXY_URL);

        setTesting(true);
        setError('');
        try {
            if (canValidateLive) {
                const res = await fetch(
                    `${NEWS_BASE}/top-headlines?language=en&pageSize=1`,
                    { headers: { 'X-Api-Key': trimmed } }
                );
                let data;
                try {
                    data = await res.json();
                } catch {
                    throw new Error(
                        'Unexpected response — proxy may not be reachable.'
                    );
                }
                if (data.status !== 'ok') {
                    throw new Error(data.message ?? 'Invalid NewsAPI key');
                }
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
        setStoredKey(trimmed);
        if (trimmedSports) {
            setStoredSportsKey(trimmedSports);
        } else {
            clearStoredSportsKey();
        }
        onSave();
        navigate('/', { replace: true });
    }

    return (
        <div className="auth-page">
            <div className="auth-logo">{SITE_NAME}</div>

            <div className="auth-card">
                <p className="auth-desc">
                    Connect your API keys to get started. Everything is saved only in your
                    browser&apos;s <code>localStorage</code> — never stored on our servers.
                </p>

                <form onSubmit={handleSubmit} className="auth-form">
                    <div className="auth-field">
                        <div className="auth-field-head">
                            <label htmlFor="newsapi-key" className="auth-field-label">
                                1. NewsAPI key
                            </label>
                            <span className="auth-field-badge">Required</span>
                        </div>
                        <p className="auth-field-help">
                            Get a free developer key at{' '}
                            <a
                                href="https://newsapi.org/register"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                newsapi.org/register
                            </a>{' '}
                            (takes ~30 seconds).
                        </p>
                        <input
                            id="newsapi-key"
                            className="auth-field-input"
                            type="text"
                            value={key}
                            onChange={(e) => setKey(e.target.value)}
                            placeholder="Paste your 32-character NewsAPI key…"
                            autoFocus
                            spellCheck={false}
                        />
                    </div>

                    <div className="auth-field">
                        <div className="auth-field-head">
                            <label htmlFor="sportsdb-key" className="auth-field-label">
                                2. TheSportsDB API key
                            </label>
                            <span className="auth-field-badge auth-field-badge--optional">
                                Optional
                            </span>
                        </div>
                        <p className="auth-field-help">
                            Powers live sports scores and fixtures via the v1 API. Leave blank to
                            use the free key (<code>{DEFAULT_SPORTS_KEY}</code> — 1 event per
                            league/search, 30 req/min), or enter your premium v1 key from{' '}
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

                    <button type="submit" className="auth-submit" disabled={testing}>
                        {testing ? 'Checking keys…' : 'Save & continue'}
                    </button>
                </form>

                <p className="auth-hint">
                    You can reveal, update, or reset either key at any time from your{' '}
                    <strong>Account</strong> page once signed in.
                </p>
            </div>

            <nav className="footer-nav" style={{ marginTop: '24px' }}>
                <a href="#/about">About</a>
                <a href="#/privacy">Privacy policy</a>
                <a href="#/terms">Terms of service</a>
                <a href="#/contact">Contact</a>
            </nav>
        </div>
    );
}
