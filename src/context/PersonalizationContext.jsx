import { createContext, useContext, useState, useCallback, useMemo } from 'react';
import { extractTerms, topInterests } from '../utils/recommend';
import {
    HISTORY_LS_KEY,
    PROFILE_LS_KEY,
    SUPPRESSED_LS_KEY,
} from '../config.js';

const PersonalizationContext = createContext(null);

function loadArray(key) {
    try {
        const parsed = JSON.parse(localStorage.getItem(key) ?? '[]');
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function loadInitialProfile(recentFallback) {
    try {
        const raw = localStorage.getItem(PROFILE_LS_KEY);
        if (raw !== null) {
            const parsed = JSON.parse(raw);
            return Array.isArray(parsed) ? parsed : [];
        }
        // One-time migration for existing users who only had dispatch_history
        if (recentFallback.length > 0) {
            localStorage.setItem(PROFILE_LS_KEY, JSON.stringify(recentFallback));
            return recentFallback;
        }
        return [];
    } catch {
        return [];
    }
}

export function PersonalizationProvider({ children }) {
    // Recently read list (managed independently from recommendation signals)
    const [history, setHistory] = useState(() => loadArray(HISTORY_LS_KEY));

    // Recommendation profile history (powers feed ranking and topic tags)
    const [profileHistory, setProfileHistory] = useState(() =>
        loadInitialProfile(loadArray(HISTORY_LS_KEY))
    );

    const [suppressedTerms, setSuppressedTerms] = useState(() => {
        try {
            const arr = JSON.parse(localStorage.getItem(SUPPRESSED_LS_KEY) ?? '[]');
            return new Set(arr);
        } catch {
            return new Set();
        }
    });

    /** Record a clicked article in both Recently read and the Feed profile */
    const trackRead = useCallback((article) => {
        const terms = extractTerms(
            `${article.title ?? ''} ${article.description ?? ''}`
        );
        const entry = {
            title: article.title,
            description: article.description,
            source: article.source?.name,
            url: article.url,
            ts: Date.now(),
            terms,
        };

        setHistory((prev) => {
            const next = [entry, ...prev.filter((h) => h.url !== entry.url)].slice(0, 120);
            localStorage.setItem(HISTORY_LS_KEY, JSON.stringify(next));
            return next;
        });

        setProfileHistory((prev) => {
            const next = [entry, ...prev.filter((h) => h.url !== entry.url)].slice(0, 120);
            localStorage.setItem(PROFILE_LS_KEY, JSON.stringify(next));
            return next;
        });
    }, []);

    /** Remove a single article from Recently read without affecting Feed profile */
    const removeRead = useCallback((url) => {
        setHistory((prev) => {
            const next = prev.filter((h) => h.url !== url);
            localStorage.setItem(HISTORY_LS_KEY, JSON.stringify(next));
            return next;
        });
    }, []);

    /** Clear all Recently read articles without affecting Feed profile */
    const clearHistory = useCallback(() => {
        localStorage.removeItem(HISTORY_LS_KEY);
        setHistory([]);
    }, []);

    /** Suppress a specific interest term from scoring and display */
    const suppressTerm = useCallback((term) => {
        setSuppressedTerms((prev) => {
            const next = new Set(prev);
            next.add(term);
            localStorage.setItem(SUPPRESSED_LS_KEY, JSON.stringify([...next]));
            return next;
        });
    }, []);

    /** Reset Feed profile only (persist [] so it stays separate from Recently read) */
    const clearAllRecommendations = useCallback(() => {
        localStorage.setItem(PROFILE_LS_KEY, '[]');
        localStorage.removeItem(SUPPRESSED_LS_KEY);
        setProfileHistory([]);
        setSuppressedTerms(new Set());
    }, []);

    const interests = useMemo(
        () => topInterests(profileHistory, suppressedTerms),
        [profileHistory, suppressedTerms]
    );

    return (
        <PersonalizationContext.Provider
            value={{
                history,
                profileHistory,
                trackRead,
                removeRead,
                clearHistory,
                interests,
                suppressedTerms,
                suppressTerm,
                clearAllRecommendations,
            }}
        >
            {children}
        </PersonalizationContext.Provider>
    );
}

export function usePersonalization() {
    const ctx = useContext(PersonalizationContext);
    if (!ctx) throw new Error('usePersonalization must be inside PersonalizationProvider');
    return ctx;
}
