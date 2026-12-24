import tmdbLogo from '../assets/tmdb-logo.svg';
import '../styles/movieCredits.css';

// TMDB asks for this notice and its logo, which may not be changed or stand out more than our own:
// https://developer.themoviedb.org/docs/faq and https://www.themoviedb.org/about/logos-attribution
export default function MovieCredits() {
    return (
        <footer className='movieCredits' aria-label='Credits'>
            <img src={tmdbLogo} alt='TMDB' width='100' height='13' />
            <p>
                Movie data and posters come from <a href='https://www.themoviedb.org'>TMDB</a>.
                This product uses the TMDB API but is not endorsed or certified by TMDB.
            </p>
        </footer>
    );
}
