import { Link } from 'react-router-dom';
import { SITE_NAME } from '../config.js';

export function Footer() {
    return (
        <footer>
            <div className="f-logo">{SITE_NAME}</div>
            <p>Powered by NewsAPI · All articles © their respective publishers</p>
            <nav className="footer-nav" aria-label="Footer navigation">
                <Link to="/about">About</Link>
                <Link to="/contact">Contact</Link>
                <Link to="/privacy">Privacy policy</Link>
                <Link to="/terms">Terms of service</Link>
            </nav>
        </footer>
    );
}
