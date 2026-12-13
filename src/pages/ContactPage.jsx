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

export function ContactPage() {
    const navigate = useNavigate();
    useEffect(() => {
        document.title = `Contact — ${SITE_NAME}`;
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
                    <h1 className="static-page-title">Contact</h1>
                    <p className="static-page-meta">
                        Questions, feedback, publisher inquiries &amp; issue tracking
                    </p>

                    <section className="static-section">
                        <h2>§ 1 — Direct email</h2>
                        <p>
                            For privacy requests, publisher or attribution inquiries, advertising
                            matters, security disclosures, or general questions, contact{' '}
                            {SITE_OWNER} directly:
                        </p>
                        <p>
                            <a href={`mailto:${CONTACT_EMAIL}`} className="static-contact-link">
                                {CONTACT_EMAIL}
                            </a>
                        </p>
                    </section>

                    <section className="static-section">
                        <h2>§ 2 — Bug reports &amp; feature requests</h2>
                        <p>
                            Found a broken layout, feed issue, or have an idea for {SITE_NAME}?
                            Please open an issue on the{' '}
                            <a
                                href={`${GITHUB_REPO}/issues`}
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                GitHub Issues tracker
                            </a>{' '}
                            so discussions remain public and searchable.
                        </p>
                        <p>
                            When reporting a bug, including your browser, screen size, and the
                            steps to reproduce helps a lot —{' '}
                            <strong>never include your NewsAPI key</strong> in public issues or
                            screenshots.
                        </p>
                        <a
                            className="static-link-btn"
                            href={`${GITHUB_REPO}/issues`}
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            Open an issue →
                        </a>
                    </section>

                    <section className="static-section">
                        <h2>§ 3 — Source code &amp; contributions</h2>
                        <p>
                            {SITE_NAME} is open-source under the MIT License. Pull requests,
                            documentation improvements, and forks are always welcome:
                        </p>
                        <ul>
                            <li>
                                <strong>Repository</strong> —{' '}
                                <a
                                    href={GITHUB_REPO}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="static-contact-link"
                                >
                                    {GITHUB_REPO}
                                </a>
                            </li>
                            <li>
                                <strong>Maintainer</strong> —{' '}
                                <a
                                    href={GITHUB_PROFILE}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="static-contact-link"
                                >
                                    {GITHUB_PROFILE}
                                </a>
                            </li>
                        </ul>
                    </section>

                    <section className="static-section">
                        <h2>§ 4 — Quick self-service</h2>
                        <ul>
                            <li>
                                <strong>API key &amp; feed reset</strong> — swap or clear your
                                NewsAPI key, suppress topics, or reset recommendations in{' '}
                                <Link to="/account">Account settings</Link>.
                            </li>
                            <li>
                                <strong>Policies &amp; terms</strong> — review browser storage,
                                Cloudflare Worker proxying, and AdSense disclosures in the{' '}
                                <Link to="/privacy">Privacy Policy</Link> and{' '}
                                <Link to="/terms">Terms of Service</Link>.
                            </li>
                        </ul>
                    </section>

                    <BackButton />
                </div>
            </main>

            <Footer />
        </>
    );
}
