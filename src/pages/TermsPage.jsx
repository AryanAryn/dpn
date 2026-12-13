import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { SITE_NAME, GITHUB_REPO, CONTACT_EMAIL } from '../config.js';
import { Masthead } from '../components/Masthead';
import { Footer } from '../components/Footer';
import { BackButton } from '../components/BackButton';

export function TermsPage() {
    const navigate = useNavigate();
    useEffect(() => {
        document.title = `Terms of service — ${SITE_NAME}`;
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
                    <h1 className="static-page-title">Terms of Service</h1>
                    <p className="static-page-meta">Effective December 13, 2026</p>

                    <section className="static-section">
                        <h2>§ 1 — Acceptance</h2>
                        <p>
                            By accessing or using {SITE_NAME} (&ldquo;the Service&rdquo;), you agree
                            to be bound by these Terms of Service. If you do not agree, please do
                            not use the Service.
                        </p>
                    </section>

                    <section className="static-section">
                        <h2>§ 2 — Description of service</h2>
                        <p>
                            {SITE_NAME} is an open-source news and sports aggregator that surfaces
                            headlines, brief excerpts, thumbnails, and links from third-party data
                            providers (NewsAPI and TheSportsDB), ranked locally in your browser with
                            optional semantic embedding assistance.
                        </p>
                        <p>
                            We do not host full article text and are not affiliated with, sponsored
                            by, or endorsed by any featured news publisher, sports league, or team.
                        </p>
                    </section>

                    <section className="static-section">
                        <h2>§ 3 — Your API keys &amp; third-party terms</h2>
                        <p>
                            News feeds require a valid{' '}
                            <a
                                href="https://newsapi.org"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                NewsAPI
                            </a>{' '}
                            key obtained under NewsAPI&apos;s own Terms of Service. Sports scores
                            use{' '}
                            <a
                                href="https://www.thesportsdb.com"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                TheSportsDB
                            </a>{' '}
                            via the free shared key or an optional personal key you provide. You are
                            solely responsible for complying with each provider&apos;s plan
                            restrictions, rate limits, and attribution rules.
                        </p>
                        <p>
                            In production, NewsAPI requests route through a stateless Cloudflare
                            Worker CORS relay provided as a convenience with no guarantee of uptime
                            or quota availability.
                        </p>
                    </section>

                    <section className="static-section">
                        <h2>§ 4 — Intellectual property</h2>
                        <p>
                            The {SITE_NAME} source code is open-source under the{' '}
                            <a
                                href="https://opensource.org/licenses/MIT"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                MIT License
                            </a>{' '}
                            and hosted at{' '}
                            <a href={GITHUB_REPO} target="_blank" rel="noopener noreferrer">
                                {GITHUB_REPO}
                            </a>
                            . News headlines, descriptions, images, and trademarks remain the
                            exclusive property of their respective publishers and owners and are
                            displayed solely for informational linking.
                        </p>
                    </section>

                    <section className="static-section">
                        <h2>§ 5 — External links &amp; advertising</h2>
                        <p>
                            Articles link to external third-party websites, and pages may display
                            advertisements via Google AdSense. We do not review, control, or assume
                            responsibility for the content, privacy practices, or claims of external
                            publishers or advertisers.
                        </p>
                    </section>

                    <section className="static-section">
                        <h2>§ 6 — Acceptable use</h2>
                        <p>When using {SITE_NAME}, you agree to follow these rules:</p>
                        <ul>
                            <li>
                                <strong>No unlawful use</strong> — do not use the Service for any
                                unlawful, fraudulent, or abusive purpose.
                            </li>
                            <li>
                                <strong>No proxy or AI abuse</strong> — do not flood, scrape, or
                                attempt to exhaust the Cloudflare Worker CORS proxy or{' '}
                                <code>/embed</code> AI endpoint.
                            </li>
                            <li>
                                <strong>No security interference</strong> — do not circumvent origin
                                restrictions, rate limits, or security controls of the Service.
                            </li>
                            <li>
                                <strong>Respect provider terms</strong> — do not use the Service in
                                violation of NewsAPI&apos;s, TheSportsDB&apos;s, or Cloudflare&apos;s
                                terms of service.
                            </li>
                        </ul>
                    </section>

                    <section className="static-section">
                        <h2>§ 7 — Disclaimer of warranties</h2>
                        <p className="static-allcaps">
                            The service is provided &ldquo;as is&rdquo; and &ldquo;as
                            available&rdquo; without warranty of any kind, express or implied,
                            including warranties of merchantability, fitness for a particular
                            purpose, non-infringement, or uninterrupted availability. We make no
                            representations regarding the accuracy, timeliness, or completeness of
                            third-party headlines, sports scores, or automated feed rankings.
                        </p>
                    </section>

                    <section className="static-section">
                        <h2>§ 8 — Limitation of liability</h2>
                        <p className="static-allcaps">
                            To the maximum extent permitted by applicable law, we shall not be
                            liable for any indirect, incidental, special, exemplary, or consequential
                            damages arising out of or in connection with your use of, or inability to
                            use, the service.
                        </p>
                    </section>

                    <section className="static-section">
                        <h2>§ 9 — Modifications &amp; availability</h2>
                        <p>
                            We may revise these Terms or update, suspend, or discontinue features of
                            the Service at any time. Continued use after changes are posted
                            constitutes acceptance of the revised Terms.
                        </p>
                    </section>

                    <section className="static-section">
                        <h2>§ 10 — Contact</h2>
                        <p>
                            Questions regarding these Terms:{' '}
                            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> or visit the{' '}
                            <a href="#/contact">Contact page</a>.
                        </p>
                    </section>

                    <BackButton />
                </div>
            </main>

            <Footer />
        </>
    );
}
