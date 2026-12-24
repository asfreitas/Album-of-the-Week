import '../styles/disc.css';

// A vinyl record, only for decoration
export default function Disc({ className = '' }) {
    return <span className={`disc ${className}`} aria-hidden='true' />;
}
