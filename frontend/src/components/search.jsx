import { useSearchParams } from 'react-router';
import AlbumCard from './albumCard';
import { Empty, LoadError, Loading } from './status';
import { useApi } from '../hooks/useApi';

import '../styles/search.css';

export default function Search() {
    // the search is in the address, so the results are still there after going back
    const [params, setParams] = useSearchParams();
    const query = params.get('q') ?? '';
    const { data: albums, error, reload } = useApi(query && '/backend/addNew?q=' + encodeURIComponent(query));

    function handleSubmit(event) {
        event.preventDefault();
        const newQuery = new FormData(event.currentTarget).get('q').trim();

        if (newQuery) {
            setParams({ q: newQuery });
        }
    }

    return (
        <div className='page'>
            <title>Add an album</title>
            <h1>Add an album</h1>
            <form className='searchForm' role='search' onSubmit={handleSubmit}>
                {/* the key keeps the text the same as the address when going back */}
                <input
                    key={query}
                    type='search'
                    name='q'
                    aria-label='Album or artist'
                    placeholder='Album or artist'
                    defaultValue={query}
                    autoFocus={!query}
                    required
                />
                <button className='button primary'>Search</button>
            </form>
            {query && !albums && !error && <Loading>Searching MusicBrainz</Loading>}
            {error && (
                <LoadError onRetry={reload}>The search didn&rsquo;t work. MusicBrainz may be busy right now.</LoadError>
            )}
            {albums?.length === 0 && (
                <Empty message={`Nothing found for “${query}”. Check the spelling, or try only the album title.`} />
            )}
            {albums?.length > 0 && (
                <div className='albumGrid'>
                    {albums.map(album => (
                        <AlbumCard key={album.album_id} album={album} to='/addalbum' state={{ album }} />
                    ))}
                </div>
            )}
        </div>
    );
}
