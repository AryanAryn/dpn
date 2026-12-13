import { CardMeta } from './CardMeta';

export function HeroMain({ article, onOpen }) {
    if (!article) return null;
    return (
        <article
            className="hero-main"
            tabIndex="0"
            aria-label={article.title}
            onClick={() => onOpen(article)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(article); } }}
        >
            {article.urlToImage && (
                <img
                    ref={(el) => {
                        if (el) el.setAttribute('fetchpriority', 'high');
                    }}
                    src={article.urlToImage}
                    alt=""
                    onError={(e) => { e.target.style.display = 'none'; }}
                />
            )}
            <div className="card-body">
                <CardMeta source={article.source?.name} time={article.publishedAt} />
                <h3 className="card-title">{article.title}</h3>
                {article.description && (
                    <div className="card-desc">{article.description}</div>
                )}
            </div>
        </article>
    );
}
