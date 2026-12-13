import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

const SITE_URL = 'https://news.aryanaryn.me';

const STATIC_ROUTES = [
    { slug: 'world', title: 'World — The Dispatch' },
    { slug: 'business', title: 'Business — The Dispatch' },
    { slug: 'technology', title: 'Technology — The Dispatch' },
    { slug: 'science', title: 'Science — The Dispatch' },
    { slug: 'health', title: 'Health — The Dispatch' },
    { slug: 'sports', title: 'Sports — The Dispatch' },
    { slug: 'culture', title: 'Culture — The Dispatch' },
    { slug: 'search', title: 'Search — The Dispatch' },
    { slug: 'about', title: 'About — The Dispatch' },
    { slug: 'privacy', title: 'Privacy policy — The Dispatch' },
    { slug: 'terms', title: 'Terms of service — The Dispatch' },
    { slug: 'contact', title: 'Contact — The Dispatch' },
    { slug: 'account', title: 'Account — The Dispatch' },
    { slug: 'auth', title: 'API keys — The Dispatch' },
];

function localPublicNewsGuard(newsApiKey, proxyUrl) {
    return {
        name: 'local-public-news-guard',
        configureServer(server) {
            server.middlewares.use('/public-newsapi', (req, res, next) => {
                if (newsApiKey || proxyUrl) return next();
                res.statusCode = 503;
                res.setHeader('Content-Type', 'application/json');
                res.end(
                    JSON.stringify({
                        status: 'error',
                        message: 'Public feed failed — stories are unavailable right now.',
                    })
                );
            });
        },
    };
}

/**
 * Emit per-route index.html copies + 404.html into dist/ so GitHub Pages serves
 * HTTP 200 OK on all clean BrowserRouter paths with matching title & canonical tags.
 */
function staticRoutesPlugin() {
    let outDir = 'dist';
    return {
        name: 'static-routes-html',
        configResolved(config) {
            outDir = config.build.outDir;
        },
        closeBundle() {
            const indexPath = path.resolve(outDir, 'index.html');
            if (!fs.existsSync(indexPath)) return;
            const baseHtml = fs.readFileSync(indexPath, 'utf-8');

            fs.writeFileSync(path.resolve(outDir, '404.html'), baseHtml);

            for (const route of STATIC_ROUTES) {
                const routeDir = path.resolve(outDir, route.slug);
                fs.mkdirSync(routeDir, { recursive: true });
                const routeUrl = `${SITE_URL}/${route.slug}`;
                const html = baseHtml
                    .replace(/<title>.*?<\/title>/, `<title>${route.title}</title>`)
                    .replace(
                        `<link rel="canonical" href="${SITE_URL}/" />`,
                        `<link rel="canonical" href="${routeUrl}" />`
                    )
                    .replace(
                        `<meta property="og:url" content="${SITE_URL}/" />`,
                        `<meta property="og:url" content="${routeUrl}" />`
                    );
                fs.writeFileSync(path.join(routeDir, 'index.html'), html);
            }
        },
    };
}

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), '');
    const proxyBase = (env.VITE_PROXY_URL ?? '').replace(/\/+$/, '');

    return {
        // Custom domain (news.aryanaryn.me) → site always lives at root /
        base: '/',
        plugins: [
            react(),
            localPublicNewsGuard(env.NEWSAPI_KEY, proxyBase),
            staticRoutesPlugin(),
        ],
        server: {
            proxy: {
                '/newsapi': {
                    target: 'https://newsapi.org',
                    changeOrigin: true,
                    rewrite: (p) => p.replace(/^\/newsapi/, ''),
                },
                '/public-newsapi': {
                    target: env.NEWSAPI_KEY ? 'https://newsapi.org' : (proxyBase || 'https://newsapi.org'),
                    changeOrigin: true,
                    rewrite: (p) => {
                        const stripped = p.replace(/^\/public-newsapi/, '');
                        if (env.NEWSAPI_KEY) {
                            const sep = stripped.includes('?') ? '&' : '?';
                            return `${stripped}${sep}apiKey=${encodeURIComponent(env.NEWSAPI_KEY)}`;
                        }
                        return `/public${stripped}`;
                    },
                },
                '/sportsdb': {
                    target: 'https://www.thesportsdb.com',
                    changeOrigin: true,
                    rewrite: (p) => p.replace(/^\/sportsdb/, ''),
                },
            },
        },
        build: {
            rollupOptions: {
                output: {
                    manualChunks: {
                        react: ['react', 'react-dom'],
                        nlp: ['compromise'],
                    },
                },
            },
        },
    };
});
