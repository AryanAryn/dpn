import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
    SITE_NAME,
    CONTACT_EMAIL,
    NEWS_LS_KEY,
    SPORTS_LS_KEY,
    SETUP_SEEN_LS_KEY,
    HISTORY_LS_KEY,
    PROFILE_LS_KEY,
    SUPPRESSED_LS_KEY,
    EMBED_VEC_LS_KEY,
} from '../config.js';
import { Masthead } from '../components/Masthead';
import { Footer } from '../components/Footer';
import { BackButton } from '../components/BackButton';

export function PrivacyPolicyPage() {
    const navigate = useNavigate();
    useEffect(() => {
        document.title = `Privacy policy — ${SITE_NAME}`;
    }, []);

    return (
        <>
            <Masthead
                activeSlug=""
                onNavigate={(slug) => navigate(slug === 'home' ? '/' : `/${slug}`)}
                onSearch={(q) => navigate(`/search?q=${encodeURIComponent(q)}`)}
            />

            <main className="content-wrapper">
                <div className="static-page">
                    <h1 className="static-page-title">Privacy Policy</h1>
                    <p className="static-page-meta">Effective December 13, 2026</p>

                    <section className="static-section">
                        <h2>§ 1 — Overview</h2>
                        <p>
                            {SITE_NAME} (&ldquo;we&rdquo;, &ldquo;the app&rdquo;) is a static
                            web application supported by a minimal, stateless Cloudflare Worker. We
                            do not require user accounts, operate no user database, and run no
                            first-party analytics or behavioural tracking scripts.
                        </p>
                    </section>

                    <section className="static-section">
                        <h2>§ 2 — Data stored in your browser</h2>
                        <p>
                            Personalisation state and preferences are stored exclusively in your
                            browser&apos;s <code>localStorage</code> under the following keys:
                        </p>
                        <ul>
                            <li>
                                <code>{NEWS_LS_KEY}</code> — optional personal NewsAPI key; if
                                unset, headlines load from the site&apos;s cached public feed.
                            </li>
                            <li>
                                <code>{SPORTS_LS_KEY}</code> — optional personal TheSportsDB key;
                                if unset, the app uses the default free public key.
                            </li>
                            <li>
                                <code>{HISTORY_LS_KEY}</code> — up to 120 recently opened articles
                                (title, source name, URL, and timestamp) powering the
                                &ldquo;Recently read&rdquo; list.
                            </li>
                            <li>
                                <code>{PROFILE_LS_KEY}</code> — up to 120 article summaries and
                                extracted NLP terms used on-device to build your Feed profile,
                                stored separately from &ldquo;Recently read&rdquo;.
                            </li>
                            <li>
                                <code>{SUPPRESSED_LS_KEY}</code> — topic terms you removed from
                                your Feed profile and home sidebar.
                            </li>
                            <li>
                                <code>{EMBED_VEC_LS_KEY}</code> — up to 300 cached semantic
                                embedding vectors keyed by public article URL so repeated visits do
                                not re-request embeddings.
                            </li>
                            <li>
                                <code>{SETUP_SEEN_LS_KEY}</code> — stores whether you completed or
                                skipped the optional first-visit setup screen.
                            </li>
                            <li>
                                <code>dispatch_shown_feed</code> — URLs and timestamps of recently
                                featured articles (retained for 6 hours) so fresh stories surface on
                                repeat visits.
                            </li>
                        </ul>
                        <p>
                            You are in full control of this data: on the{' '}
                            <Link to="/account">Account</Link> page, you can update or clear your
                            NewsAPI and TheSportsDB keys, remove individual items or clear all of
                            <strong> Recently read</strong>, and{' '}
                            <strong>Reset feed profile</strong> independently without affecting
                            your reading history or API keys. Clearing site data in your browser
                            removes all stored keys immediately.
                        </p>
                    </section>

                    <section className="static-section">
                        <h2>§ 3 — Server requests &amp; stateless proxy</h2>
                        <p>
                            Your reading history, removed topics, and feed profile never leave your
                            browser. In production, the app communicates with a stateless
                            Cloudflare Worker only for three technical functions:
                        </p>
                        <ul>
                            <li>
                                <strong>Public cached feed (<code>GET /public/v2/*</code>)</strong>{' '}
                                — when you have not added a personal NewsAPI key, headlines and
                                search results are served from an edge-cached public proxy backed by
                                the site&apos;s server-side Worker secret.
                            </li>
                            <li>
                                <strong>Personal NewsAPI CORS relay (<code>GET /v2/*</code>)</strong>{' '}
                                — when you provide your own NewsAPI key, the Worker forwards your{' '}
                                <code>X-Api-Key</code> header to NewsAPI and strips{' '}
                                <code>Set-Cookie</code> headers on responses. Keys are never stored
                                or logged by the Worker.
                            </li>
                            <li>
                                <strong>Semantic embeddings (<code>POST /embed</code>)</strong> —
                                when personalisation is active in production, batches of up to 25
                                public article titles and descriptions (trimmed to 512 characters)
                                are sent to generate 384-dimensional vectors via Cloudflare Workers
                                AI. No API key, reading history, or user identifier is transmitted.
                            </li>
                        </ul>
                    </section>

                    <section className="static-section">
                        <h2>§ 4 — Third-party services</h2>
                        <ul>
                            <li>
                                <strong>NewsAPI</strong> — supplies news headlines and search
                                results using your API key. See{' '}
                                <a
                                    href="https://newsapi.org/privacy"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    NewsAPI&apos;s Privacy Policy
                                </a>
                                .
                            </li>
                            <li>
                                <strong>TheSportsDB</strong> — sports scores and fixtures are
                                fetched directly from TheSportsDB in production using your custom
                                key (if provided) or the default public key; no personal reading
                                history is transmitted.
                            </li>
                            <li>
                                <strong>Cloudflare Workers &amp; Workers AI</strong> — runs the
                                stateless proxy and <code>bge-small-en-v1.5</code> embedding
                                model. See{' '}
                                <a
                                    href="https://www.cloudflare.com/privacypolicy/"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    Cloudflare&apos;s Privacy Policy
                                </a>
                                .
                            </li>
                            <li>
                                <strong>GitHub Pages</strong> — hosts the static frontend files;
                                GitHub may record standard server access logs (such as IP address
                                and user agent). See{' '}
                                <a
                                    href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    GitHub&apos;s Privacy Statement
                                </a>
                                .
                            </li>
                            <li>
                                <strong>Google AdSense</strong> — third-party vendors, including
                                Google, use cookies or device identifiers to serve ads based on
                                prior visits to this or other websites. See{' '}
                                <a
                                    href="https://policies.google.com/technologies/ads"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    How Google uses information from sites that use its services
                                </a>{' '}
                                and{' '}
                                <a
                                    href="https://policies.google.com/privacy"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    Google&apos;s Privacy Policy
                                </a>
                                .
                            </li>
                            <li>
                                <strong>Google Fonts</strong> — typography stylesheets are loaded
                                from Google&apos;s CDN; Google may log standard request metadata
                                per CDN operation.
                            </li>
                        </ul>
                    </section>

                    <section className="static-section">
                        <h2>§ 5 — Cookies &amp; advertising choices</h2>
                        <p>
                            {SITE_NAME} sets no first-party cookies. Google AdSense and its
                            advertising partners may set cookies for ad delivery, frequency capping,
                            or personalisation. You can opt out of personalised advertising at any
                            time through{' '}
                            <a
                                href="https://adssettings.google.com"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                Google Ads Settings
                            </a>{' '}
                            or disable third-party cookies in your browser preferences.
                        </p>
                    </section>

                    <section className="static-section">
                        <h2>§ 6 — Children&apos;s privacy</h2>
                        <p>
                            This service is not directed at children under 13 (or the minimum age
                            required in your jurisdiction). We do not knowingly collect personal
                            data from children.
                        </p>
                    </section>

                    <section className="static-section">
                        <h2>§ 7 — Changes to this policy</h2>
                        <p>
                            We may update this Privacy Policy as the app evolves. Revisions take
                            effect when published on this page with an updated effective date.
                        </p>
                    </section>

                    <section className="static-section">
                        <h2>§ 8 — Contact</h2>
                        <p>
                            Questions or privacy requests:{' '}
                            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> or via our{' '}
                            <Link to="/contact">Contact page</Link>.
                        </p>
                    </section>

                    <BackButton />
                </div>
            </main>

            <Footer />
        </>
    );
}
