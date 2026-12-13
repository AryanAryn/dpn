import { useState, useEffect } from 'react';
import { CardMeta } from './CardMeta';

export function FeedCard({ article, onOpen }) {
    const [imgFailed, setImgFailed] = useState(false);

    useEffect(() => {
        setImgFailed(false);
    }, [article?.urlToImage]);

    if (!article) return null;
    const letter = (article.source?.name ?? 'N')[0].toUpperCase();
    const showImage = Boolean(article.urlToImage) && !imgFailed;

    return (
        <article
            className="feed-card"
            tabIndex="0"
            aria-label={article.title}
            onClick={() => onOpen(article)}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpen(article);
                }
            }}
        >
            {showImage ? (
                <img
                    src={article.urlToImage}
                    alt=""
                    loading="lazy"
                    onError={() => setImgFailed(true)}
                />
            ) : (
                <div className="no-img-placeholder">
                    <span>{letter}</span>
                </div>
            )}
            <CardMeta source={article.source?.name} time={article.publishedAt} />
            <h3 className="card-title">{article.title}</h3>
            {article.description && (
                <div className="card-desc">{article.description}</div>
            )}
        </article>
    );
}
