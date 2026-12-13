import { useState, useCallback, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    getStoredKey,
    setStoredKey,
    clearStoredKey,
    validateNewsKey,
} from '../api/newsApi';
import {
    getStoredSportsKey,
    setStoredSportsKey,
    clearStoredSportsKey,
    validateSportsKey,
} from '../api/sportsApi';
import { usePersonalization } from '../context/PersonalizationContext';
import { topInterests } from '../utils/recommend';
import { fmtTime } from '../utils/time';
import { DEFAULT_SPORTS_KEY, SITE_NAME } from '../config.js';
import { Masthead } from '../components/Masthead';
import { Footer } from '../components/Footer';
import { BackButton } from '../components/BackButton';

const HISTORY_PREVIEW_COUNT = 8;

function EyeToggleIcon({ visible }) {
    return visible ? (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            width="16"
            height="16"
        >
            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
            <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
            <line x1="1" y1="1" x2="23" y2="23" />
        </svg>
    ) : (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            width="16"
            height="16"
        >
            <path d="M1 12S5 4 12 4s11 8 11 8-4 8-11 8S1 12 1 12z" />
            <circle cx="12" cy="12" r="3" />
        </svg>
    );
}

function maskKey(val) {
    if (!val) return '';
    if (val.length <= 8) return '•'.repeat(val.length);
    return val.slice(0, 6) + '••••••••••••••••••••' + val.slice(-4);
}

export function AccountPage({ onKeyChange }) {
    const navigate = useNavigate();
    const [revealed, setRevealed] = useState(false);
    const [sportsRevealed, setSportsRevealed] = useState(false);
    const [showResetConfirm, setShowResetConfirm] = useState(false);
    const [showClearHistoryConfirm, setShowClearHistoryConfirm] = useState(false);
    const [showAllHistory, setShowAllHistory] = useState(false);

    const [customNewsKey, setCustomNewsKey] = useState(() => getStoredKey());
    const [editingNews, setEditingNews] = useState(false);
    const [newsDraft, setNewsDraft] = useState('');
    const [newsSaving, setNewsSaving] = useState(false);
    const [newsError, setNewsError] = useState('');

    const [customSportsKey, setCustomSportsKey] = useState(() => getStoredSportsKey());
    const [editingSports, setEditingSports] = useState(false);
    const [sportsDraft, setSportsDraft] = useState('');
    const [sportsSaving, setSportsSaving] = useState(false);
    const [sportsError, setSportsError] = useState('');

    const {
        history,
        profileHistory,
        removeRead,
        clearHistory,
        suppressedTerms,
        suppressTerm,
        clearAllRecommendations,
    } = usePersonalization();
    const activeInterests = useMemo(
        () => topInterests(profileHistory, suppressedTerms, 20),
        [profileHistory, suppressedTerms]
    );

    useEffect(() => {
        document.title = `Account — ${SITE_NAME}`;
    }, []);

    const handleNavigate = useCallback((slug) => {
        navigate(slug === 'home' ? '/' : `/${slug}`);
    }, [navigate]);

    const handleSearch = useCallback((q) => {
        navigate(`/search?q=${encodeURIComponent(q)}`);
    }, [navigate]);

    function openNewsEditor() {
        setNewsDraft(customNewsKey);
        setNewsError('');
        setEditingNews(true);
    }

    async function handleSaveNewsKey(e) {
        e.preventDefault();
        const trimmed = newsDraft.trim();
        if (!trimmed) {
            clearStoredKey();
            setCustomNewsKey('');
            setRevealed(false);
            setEditingNews(false);
            setNewsError('');
            onKeyChange?.();
            return;
        }

        setNewsSaving(true);
        setNewsError('');
        try {
            await validateNewsKey(trimmed);
            setStoredKey(trimmed);
            setCustomNewsKey(trimmed);
            setEditingNews(false);
            onKeyChange?.();
        } catch (err) {
            setNewsError(err.message ?? 'Could not validate NewsAPI key.');
        } finally {
            setNewsSaving(false);
        }
    }

    function handleResetNewsKey() {
        clearStoredKey();
        setCustomNewsKey('');
        setRevealed(false);
        setEditingNews(false);
        setNewsError('');
        onKeyChange?.();
    }

    function openSportsEditor() {
        setSportsDraft(customSportsKey);
        setSportsError('');
        setEditingSports(true);
    }

    async function handleSaveSportsKey(e) {
        e.preventDefault();
        const trimmed = sportsDraft.trim();
        if (!trimmed) {
            clearStoredSportsKey();
            setCustomSportsKey('');
            setSportsRevealed(false);
            setEditingSports(false);
            setSportsError('');
            return;
        }

        setSportsSaving(true);
        setSportsError('');
        try {
            await validateSportsKey(trimmed);
            setStoredSportsKey(trimmed);
            setCustomSportsKey(trimmed);
            setEditingSports(false);
        } catch (err) {
            setSportsError(err.message ?? 'Could not validate TheSportsDB key.');
        } finally {
            setSportsSaving(false);
        }
    }

    function handleResetSportsKey() {
        clearStoredSportsKey();
        setCustomSportsKey('');
        setSportsRevealed(false);
        setEditingSports(false);
        setSportsError('');
    }

    const visibleHistory = showAllHistory
        ? history
        : history.slice(0, HISTORY_PREVIEW_COUNT);

    return (
        <>
            <Masthead
                activeSlug="account"
                onNavigate={handleNavigate}
                onSearch={handleSearch}
            />

            <main className="content-wrapper">
                <div className="account-page">
                    <div className="account-header">
                        <div className="account-header-main">
                            <div className="account-avatar" aria-hidden="true">
                                <svg
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.5"
                                >
                                    <circle cx="12" cy="8" r="4" />
                                    <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
                                </svg>
                            </div>
                            <div>
                                <h1 className="account-title">Your Account</h1>
                                <p className="account-subtitle">
                                    Manage optional API keys, feed profile, and reading history.
                                </p>
                            </div>
                        </div>

                        <div className="account-stats" aria-label="Account summary">
                            <div className="account-stat">
                                <div className="account-stat-num">{history.length}</div>
                                <div className="account-stat-label">Read</div>
                            </div>
                            <div className="account-stat">
                                <div className="account-stat-num">{activeInterests.length}</div>
                                <div className="account-stat-label">Topics</div>
                            </div>
                        </div>
                    </div>

                    <div className="account-grid">
                        {/* Grouped API credentials */}
                        <section className="account-panel" aria-labelledby="credentials-heading">
                            <div className="account-panel-head">
                                <h2 className="account-panel-title" id="credentials-heading">
                                    API credentials
                                </h2>
                                <span className="account-panel-meta">Stored in browser</span>
                            </div>

                            <div className="account-cred-group">
                                <div className="account-cred-head">
                                    <h3 className="account-cred-title">NewsAPI</h3>
                                    <span
                                        className={`account-cred-badge${
                                            customNewsKey ? '' : ' account-cred-badge--muted'
                                        }`}
                                    >
                                        {customNewsKey
                                            ? 'Custom key active'
                                            : 'Using public feed'}
                                    </span>
                                </div>

                                <div className="account-key-row">
                                    <code className="account-key-value">
                                        {customNewsKey
                                            ? (revealed ? customNewsKey : maskKey(customNewsKey))
                                            : 'Public edition feed (shared edge cache)'}
                                    </code>
                                    {customNewsKey && (
                                        <button
                                            className="account-btn-ghost"
                                            onClick={() => setRevealed((v) => !v)}
                                            aria-label={
                                                revealed ? 'Hide NewsAPI key' : 'Reveal NewsAPI key'
                                            }
                                            title={revealed ? 'Hide key' : 'Reveal key'}
                                        >
                                            <EyeToggleIcon visible={revealed} />
                                        </button>
                                    )}
                                </div>

                                <p className="account-key-note">
                                    Headlines load automatically from the site&apos;s cached public
                                    feed. Optionally add your own free key from{' '}
                                    <a
                                        href="https://newsapi.org/register"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        newsapi.org/register
                                    </a>{' '}
                                    for dedicated personal quota and uncached queries.
                                </p>

                                {!editingNews ? (
                                    <div className="account-panel-actions">
                                        <button
                                            className="account-btn-danger"
                                            onClick={openNewsEditor}
                                        >
                                            {customNewsKey
                                                ? 'Change NewsAPI key'
                                                : 'Set custom NewsAPI key'}
                                        </button>
                                        {customNewsKey && (
                                            <button
                                                className="account-btn-ghost account-btn-ghost-text"
                                                onClick={handleResetNewsKey}
                                            >
                                                Use public feed
                                            </button>
                                        )}
                                    </div>
                                ) : (
                                    <form
                                        onSubmit={handleSaveNewsKey}
                                        className="account-edit-form"
                                    >
                                        <div className="auth-input-row">
                                            <input
                                                type="text"
                                                value={newsDraft}
                                                onChange={(e) => setNewsDraft(e.target.value)}
                                                placeholder="32-char NewsAPI key (blank for public feed)…"
                                                spellCheck={false}
                                                autoFocus
                                            />
                                            <button type="submit" disabled={newsSaving}>
                                                {newsSaving ? 'Checking…' : 'Save key'}
                                            </button>
                                        </div>

                                        {newsError && <div className="auth-error">{newsError}</div>}

                                        <div className="account-edit-actions">
                                            <button
                                                type="button"
                                                className="account-btn-ghost account-btn-ghost-text"
                                                onClick={() => {
                                                    setEditingNews(false);
                                                    setNewsError('');
                                                }}
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    </form>
                                )}
                            </div>

                            <div className="account-cred-group">
                                <div className="account-cred-head">
                                    <h3 className="account-cred-title">TheSportsDB</h3>
                                    <span
                                        className={`account-cred-badge${
                                            customSportsKey ? '' : ' account-cred-badge--muted'
                                        }`}
                                    >
                                        {customSportsKey
                                            ? 'Custom key active'
                                            : 'Using free default'}
                                    </span>
                                </div>

                                <div className="account-key-row">
                                    <code className="account-key-value">
                                        {customSportsKey
                                            ? (sportsRevealed
                                                ? customSportsKey
                                                : maskKey(customSportsKey))
                                            : `${DEFAULT_SPORTS_KEY} (free public default)`}
                                    </code>
                                    {customSportsKey && (
                                        <button
                                            className="account-btn-ghost"
                                            onClick={() => setSportsRevealed((v) => !v)}
                                            aria-label={
                                                sportsRevealed
                                                    ? 'Hide TheSportsDB key'
                                                    : 'Reveal TheSportsDB key'
                                            }
                                            title={sportsRevealed ? 'Hide key' : 'Reveal key'}
                                        >
                                            <EyeToggleIcon visible={sportsRevealed} />
                                        </button>
                                    )}
                                </div>

                                <p className="account-key-note">
                                    Powers live scores, upcoming fixtures, and sports search via the
                                    v1 API. Leave unset for the free key (
                                    <code>{DEFAULT_SPORTS_KEY}</code> — 1 event per league/search,
                                    30 req/min), or enter your premium v1 key from{' '}
                                    <a
                                        href="https://www.thesportsdb.com/documentation"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        thesportsdb.com/documentation
                                    </a>{' '}
                                    for higher limits.
                                </p>

                                {!editingSports ? (
                                    <div className="account-panel-actions">
                                        <button
                                            className="account-btn-danger"
                                            onClick={openSportsEditor}
                                        >
                                            {customSportsKey ? 'Change SportsDB key' : 'Set custom key'}
                                        </button>
                                        {customSportsKey && (
                                            <button
                                                className="account-btn-ghost account-btn-ghost-text"
                                                onClick={handleResetSportsKey}
                                            >
                                                Use free default ({DEFAULT_SPORTS_KEY})
                                            </button>
                                        )}
                                    </div>
                                ) : (
                                    <form
                                        onSubmit={handleSaveSportsKey}
                                        className="account-edit-form"
                                    >
                                        <div className="auth-input-row">
                                            <input
                                                type="text"
                                                value={sportsDraft}
                                                onChange={(e) => setSportsDraft(e.target.value)}
                                                placeholder={`Enter TheSportsDB key (blank for ${DEFAULT_SPORTS_KEY})…`}
                                                spellCheck={false}
                                                autoFocus
                                            />
                                            <button type="submit" disabled={sportsSaving}>
                                                {sportsSaving ? 'Checking…' : 'Save key'}
                                            </button>
                                        </div>

                                        {sportsError && (
                                            <div className="auth-error">{sportsError}</div>
                                        )}

                                        <div className="account-edit-actions">
                                            <button
                                                type="button"
                                                className="account-btn-ghost account-btn-ghost-text"
                                                onClick={() => {
                                                    setEditingSports(false);
                                                    setSportsError('');
                                                }}
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    </form>
                                )}
                            </div>
                        </section>

                        {/* Single black Feed profile block */}
                        <aside className="account-feed-box" aria-labelledby="feed-profile-heading">
                            <div className="account-feed-head">
                                <h2 className="account-feed-title" id="feed-profile-heading">
                                    Feed profile
                                </h2>
                                <span className="account-feed-status">
                                    {profileHistory.length > 0 ? 'Personalised' : 'Default'}
                                </span>
                            </div>

                            {activeInterests.length > 0 ? (
                                <>
                                    <p className="account-feed-desc">
                                        Built locally from {profileHistory.length}{' '}
                                        {profileHistory.length === 1 ? 'article' : 'articles'} via
                                        named-entity ranking and semantic similarity. Tap × to
                                        remove a topic from your feed.
                                    </p>
                                    <ul
                                        className="account-feed-tags"
                                        aria-label="Feed profile topics"
                                    >
                                        {activeInterests.map((term) => (
                                            <li key={term} className="account-feed-tag">
                                                <span>{term}</span>
                                                <button
                                                    className="account-feed-tag-remove"
                                                    aria-label={`Remove ${term}`}
                                                    onClick={() => suppressTerm(term)}
                                                >
                                                    ×
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                </>
                            ) : (
                                <p className="account-feed-desc">
                                    {profileHistory.length > 0
                                        ? 'All extracted topics were removed — keep reading or reset your feed profile to rebuild your interests.'
                                        : 'No active topic profile yet. Stories you open on the front page automatically shape your personalised feed.'}
                                </p>
                            )}

                            {suppressedTerms.size > 0 && (
                                <p className="account-feed-meta">
                                    {suppressedTerms.size}{' '}
                                    {suppressedTerms.size === 1 ? 'topic' : 'topics'} removed from
                                    recommendations.
                                </p>
                            )}

                            {(profileHistory.length > 0 || suppressedTerms.size > 0) && (
                                <div className="account-feed-actions">
                                    {!showResetConfirm ? (
                                        <button
                                            className="account-feed-reset"
                                            onClick={() => setShowResetConfirm(true)}
                                        >
                                            Reset feed profile
                                        </button>
                                    ) : (
                                        <div className="account-feed-confirm">
                                            <p>
                                                Resets feed ranking and removed topics. Recently
                                                read and your API keys stay untouched.
                                            </p>
                                            <div className="account-confirm-btns">
                                                <button
                                                    className="account-feed-reset"
                                                    onClick={() => {
                                                        clearAllRecommendations();
                                                        setShowResetConfirm(false);
                                                    }}
                                                >
                                                    Yes, reset profile
                                                </button>
                                                <button
                                                    className="account-feed-cancel"
                                                    onClick={() => setShowResetConfirm(false)}
                                                >
                                                    Cancel
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </aside>
                    </div>

                    {/* Full-width Recently read archive — independent of Feed profile */}
                    <section
                        className="account-panel account-history-panel"
                        aria-labelledby="recently-read-heading"
                    >
                        <div className="account-history-head">
                            <div className="account-history-head-left">
                                <h2 className="account-panel-title" id="recently-read-heading">
                                    Recently read
                                </h2>
                                <span className="account-panel-meta">
                                    {history.length} {history.length === 1 ? 'article' : 'articles'}
                                </span>
                            </div>

                            {history.length > 0 && !showClearHistoryConfirm && (
                                <button
                                    className="account-btn-ghost account-btn-ghost-text"
                                    onClick={() => setShowClearHistoryConfirm(true)}
                                >
                                    Clear all
                                </button>
                            )}
                        </div>

                        {showClearHistoryConfirm && (
                            <div className="account-confirm">
                                <p>
                                    Remove all {history.length} articles from Recently read? Your
                                    Feed profile will not be affected.
                                </p>
                                <div className="account-confirm-btns">
                                    <button
                                        className="account-btn-danger"
                                        onClick={() => {
                                            clearHistory();
                                            setShowClearHistoryConfirm(false);
                                            setShowAllHistory(false);
                                        }}
                                    >
                                        Yes, clear all
                                    </button>
                                    <button
                                        className="account-btn-ghost account-btn-ghost-text"
                                        onClick={() => setShowClearHistoryConfirm(false)}
                                    >
                                        Cancel
                                    </button>
                                </div>
                            </div>
                        )}

                        {history.length > 0 ? (
                            <>
                                <div className="account-history-list">
                                    {visibleHistory.map((h, i) => (
                                        <div key={h.url ?? i} className="account-history-row">
                                            <div className="account-history-info">
                                                <a
                                                    className="account-history-title"
                                                    href={h.url}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                >
                                                    {h.title}
                                                </a>
                                                <div className="account-history-meta">
                                                    {h.source ?? 'Publisher'}
                                                    {h.ts ? ` · ${fmtTime(h.ts)}` : ''}
                                                </div>
                                            </div>
                                            <button
                                                className="account-history-remove"
                                                aria-label={`Remove ${h.title} from recently read`}
                                                title="Remove from recently read"
                                                onClick={() => removeRead(h.url)}
                                            >
                                                ×
                                            </button>
                                        </div>
                                    ))}
                                </div>

                                {history.length > HISTORY_PREVIEW_COUNT && (
                                    <div className="account-history-more">
                                        <button
                                            className="account-btn-ghost account-btn-ghost-text"
                                            onClick={() => setShowAllHistory((v) => !v)}
                                        >
                                            {showAllHistory
                                                ? 'Show fewer'
                                                : `Show all (${history.length})`}
                                        </button>
                                    </div>
                                )}
                            </>
                        ) : (
                            <p className="account-history-empty">
                                No recently read articles saved. Stories you open on the feed
                                appear here and can be removed individually or cleared anytime.
                            </p>
                        )}
                    </section>

                    <BackButton />
                </div>
            </main>

            <Footer />
        </>
    );
}
