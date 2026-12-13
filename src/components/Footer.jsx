import { SITE_NAME } from '../config.js';

export function Footer() {
    return (
        <footer>
            <div className="f-logo">{SITE_NAME}</div>
            <p>Powered by NewsAPI · All articles © their respective publishers</p>
            <nav className="footer-nav" aria-label="Footer navigation">
                <a href="#/about">About</a>
                <a href="#/contact">Contact</a>
                <a href="#/privacy">Privacy policy</a>
                <a href="#/terms">Terms of service</a>
            </nav>
        </footer>
    );
}
