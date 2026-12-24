import '../styles/movieDetails.css';

export default function MovieDetails({ movie }) {
    const facts = [
        { label: 'Starring', values: movie.actors },
        { label: 'Genre', values: movie.genres }
    ].filter(({ values }) => values.length > 0);

    return (
        <div className='movieDetails'>
            {movie.overview && <p>{movie.overview}</p>}
            {facts.length > 0 && (
                <dl>
                    {facts.map(({ label, values }) => (
                        <div key={label}>
                            <dt>{label}</dt>
                            <dd>{values.join(', ')}</dd>
                        </div>
                    ))}
                </dl>
            )}
        </div>
    );
}
