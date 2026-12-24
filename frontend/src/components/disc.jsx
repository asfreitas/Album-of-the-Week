import '../styles/disc.css';

// A vinyl record, or a DVD for movies. Only for decoration.
export default function Disc({ kind, className = '' }) {
    return <span className={`disc ${kind?.name === 'movie' ? 'dvd' : ''} ${className}`} aria-hidden='true' />;
}
