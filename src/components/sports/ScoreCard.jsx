/**
 * ScoreCard – compact result/fixture card for TheSportsDB events.
 *
 * Expected shape of `event` — from TheSportsDB v1 eventspastleague / eventsnextleague:
 *   idEvent, strHomeTeam, strAwayTeam, intHomeScore, intAwayScore,
 *   dateEvent, strTime, strStatus, strLeague, _leagueName, _sport
 */

function formatEventDate(dateStr) {
    if (!dateStr) return '';
    // Anchor YYYY-MM-DD at noon local time to avoid UTC midnight day-shift
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
    const d = match
        ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
        : new Date(dateStr);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function ScoreCard({ event }) {
    const hasScore =
        event.intHomeScore !== null &&
        event.intHomeScore !== '' &&
        event.intHomeScore !== undefined &&
        event.intAwayScore !== null &&
        event.intAwayScore !== '' &&
        event.intAwayScore !== undefined;

    const homeScore = Number(event.intHomeScore);
    const awayScore = Number(event.intAwayScore);
    const homeWon = hasScore && !Number.isNaN(homeScore) && !Number.isNaN(awayScore) && homeScore > awayScore;
    const awayWon = hasScore && !Number.isNaN(homeScore) && !Number.isNaN(awayScore) && awayScore > homeScore;

    const dateStr = formatEventDate(event.dateEvent);
    const timeStr = event.strTime
        ? event.strTime.slice(0, 5) // "HH:MM"
        : '';

    const statusLine = hasScore
        ? (event.strStatus || 'Final')
        : [dateStr, timeStr].filter(Boolean).join(' · ');

    return (
        <div className="score-card">
            <div className="score-league">{event._leagueName ?? event.strLeague}</div>
            <div className="score-teams">
                <span className={`score-team${homeWon ? ' score-winner' : ''}`}>
                    {event.strHomeTeam}
                </span>
                <span className="score-vs">
                    {hasScore
                        ? `${event.intHomeScore} – ${event.intAwayScore}`
                        : 'vs'}
                </span>
                <span className={`score-team${awayWon ? ' score-winner' : ''}`}>
                    {event.strAwayTeam}
                </span>
            </div>
            <div className="score-status">{statusLine}</div>
        </div>
    );
}
