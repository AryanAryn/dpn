import { useState, useEffect } from 'react';
import {
    fetchTopHeadlines,
    fetchCategory,
    fetchSearch,
} from '../api/newsApi';

/**
 * Fetch news articles for a given section or search query.
 * Returns { articles, loading, error }.
 */
export function useNews({ section, query }) {
    const [articles, setArticles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [errorMeta, setErrorMeta] = useState(null);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setError(null);
        setErrorMeta(null);

        const fetch = async () => {
            try {
                let data;
                if (section === 'search') {
                    const trimmed = (query ?? '').trim();
                    data = trimmed ? await fetchSearch(trimmed) : [];
                } else if (section === 'home') {
                    data = await fetchTopHeadlines();
                } else {
                    data = await fetchCategory(section);
                }
                if (!cancelled) {
                    setArticles(data);
                    setLoading(false);
                }
            } catch (err) {
                if (!cancelled) {
                    setError(err.message ?? 'Failed to load articles.');
                    setErrorMeta({
                        status: err.status ?? 0,
                        code: err.code ?? '',
                        isRateLimit: Boolean(err.isRateLimit),
                        isAuthError: Boolean(err.isAuthError),
                        isPersonalKey: Boolean(err.isPersonalKey),
                    });
                    setLoading(false);
                }
            }
        };

        fetch();
        return () => { cancelled = true; };
    }, [section, query]);

    return { articles, loading, error, errorMeta };
}
