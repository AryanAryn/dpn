import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
    SITE_NAME,
    SITE_OWNER,
    GITHUB_REPO,
    GITHUB_PROFILE,
    CONTACT_EMAIL,
} from '../config.js';
import { Masthead } from '../components/Masthead';
import { Footer } from '../components/Footer';
import { BackButton } from '../components/BackButton';

export function AboutPage() {
    const navigate = useNavigate();
    useEffect(() => {
        document.title = `About — ${SITE_NAME}`;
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
                    <h1 className="static-page-title">About {SITE_NAME}</h1>
                    <p className="static-page-meta">
                        Open-source news &amp; sports aggregator
                    </p>

                    <section className="static-section">
                        <h2>§ 1 — Overview</h2>
                        <p>
                            {SITE_NAME} is an open-source, broadsheet-style news and sports
                            aggregator. It brings together top stories across eight editorial
                            sections (Home, World, Business, Technology, Science, Health,
                            Sports, and Culture) from{' '}
                            <a
                                href="https://newsapi.org"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                NewsAPI
                            </a>
                            , alongside live match results and upcoming fixtures across major
                            leagues from{' '}
                            <a
                                href="https://www.thesportsdb.com"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                TheSportsDB
                            </a>
                            .
                        </p>
                        <p>
                            There are no user accounts, login walls, or tracking databases. Every
                            page works immediately via the site&apos;s edge-cached public feed, and
                            you can optionally supply your own NewsAPI or TheSportsDB keys in{' '}
                            <Link to="/account">Account</Link> (stored solely in your browser&apos;s{' '}
                            <code>localStorage</code>).
                        </p>
                    </section>

                    <section className="static-section">
                        <h2>§ 2 — How personalisation works</h2>
                        <p>
                            {SITE_NAME} ranks your home feed in two stages so stories load
                            immediately without sacrificing relevance:
                        </p>
                        <ul>
                            <li>
                                <strong>On-device TF-IDF + NLP</strong> — extracts named entities
                                (people, places, organisations, and topics) using{' '}
                                <code>compromise</code>, applies a 3-day recency half-life to your
                                reading history, and adds a 22% source-diversity penalty so no
                                single publication dominates.
                            </li>
                            <li>
                                <strong>Semantic embeddings</strong> — in production, article
                                titles and short descriptions are encoded into 384-dimensional
                                vectors via Cloudflare Workers AI (<code>bge-small-en-v1.5</code>)
                                and cached locally. Your 30 most recently read stories form a taste
                                profile blended 70% semantic similarity and 30% TF-IDF.
                            </li>
                            <li>
                                <strong>Full topic control</strong> — inspect your top interest tags
                                on the home sidebar, remove individual topics, or reset your feed
                                profile independently of Recently read from the{' '}
                                <Link to="/account">Account</Link> page.
                            </li>
                        </ul>
                    </section>

                    <section className="static-section">
                        <h2>§ 3 — Privacy-first architecture</h2>
                        <p>
                            The frontend is a static React application with no user database and no
                            first-party analytics. In production, a stateless Cloudflare Worker
                            handles three tasks: serving the edge-cached public NewsAPI feed via a
                            server-side Worker secret, forwarding optional personal{' '}
                            <code>X-Api-Key</code> requests with CORS headers (without logging or
                            storing keys), and computing semantic embeddings from public article
                            snippets. Your reading history and feed profile never leave your device.
                        </p>
                    </section>

                    <section className="static-section">
                        <h2>§ 4 — Key features</h2>
                        <ul>
                            <li>
                                <strong>Broadsheet layout</strong> — hero grid, three-column band,
                                main + sidebar feed, and editorial strip.
                            </li>
                            <li>
                                <strong>Hybrid personalisation</strong> — instant TF-IDF + NLP
                                ranking upgraded with semantic embeddings and topic suppression.
                            </li>
                            <li>
                                <strong>Live sports &amp; ticker</strong> — breaking-news ticker
                                plus recent results and upcoming fixtures.
                            </li>
                            <li>
                                <strong>Sports-aware search</strong> — match scores surfaced
                                alongside relevant news articles.
                            </li>
                            <li>
                                <strong>Accessible article preview</strong> — HTML-cleaned modal
                                with keyboard focus trap and direct publisher links.
                            </li>
                            <li>
                                <strong>Responsive design</strong> — mobile-first navigation with
                                semantic HTML landmarks.
                            </li>
                        </ul>
                    </section>

                    <section className="static-section">
                        <h2>§ 5 — Open source</h2>
                        <p>
                            All source code — including the frontend and Cloudflare Worker — is
                            publicly available on GitHub under the MIT License. Bug reports, pull
                            requests, and forks are welcome.
                        </p>
                        <a
                            className="static-link-btn"
                            href={GITHUB_REPO}
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            View on GitHub →
                        </a>
                    </section>

                    <section className="static-section">
                        <h2>§ 6 — Built by</h2>
                        <p>
                            Designed and maintained by{' '}
                            <a href={GITHUB_PROFILE} target="_blank" rel="noopener noreferrer">
                                {SITE_OWNER}
                            </a>
                            . Have feedback or legal questions? Reach out via{' '}
                            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> or visit the{' '}
                            <Link to="/contact">Contact page</Link>.
                        </p>
                        <p>
                            Originally built through conversational AI-assisted development with{' '}
                            <a
                                href="https://www.anthropic.com/claude"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                Claude Sonnet 4.6
                            </a>{' '}
                            by Anthropic.
                        </p>
                    </section>

                    <BackButton />
                </div>
            </main>

            <Footer />
        </>
    );
}
