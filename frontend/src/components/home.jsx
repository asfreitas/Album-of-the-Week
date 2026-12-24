import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import AlbumCard from './albumCard';
import Cover from './cover';
import Disc from './disc';
import { Score } from './stars';
import { Empty, LoadError, Loading } from './status';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../hooks/useAuth';
import { useSavedScroll } from '../hooks/useScroll';

import '../styles/home.css';

// The backend returns the oldest addition first
const sorts = {
    added: { label: 'Recently added', sort: albums => albums.toReversed() },
    year: { label: 'Release year', sort: albums => albums.toSorted((a, b) => a.releaseDate - b.releaseDate) },
    rating: {
        label: 'Highest rated',
        sort: albums => albums.toSorted((a, b) => (b.averageRating ?? -1) - (a.averageRating ?? -1))
    }
};

function matches(album, filter) {
    return [album.title, album.artist?.name, album.user?.username, album.releaseDate]
        .some(text => text?.toLowerCase().includes(filter.trim().toLowerCase()));
}

function WeeklyAlbum({ album }) {
    return (
        <section className='weekly' aria-labelledby='weekly-title'>
            <Link className='sleeve' to={`/albums/${album.album_id}`} tabIndex={-1} aria-hidden='true'>
                <Disc />
                <Cover album={album} />
            </Link>
            <div className='weeklyInfo'>
                <p className='weeklyLabel'>This week we&rsquo;re listening to</p>
                <h1 id='weekly-title'>{album.title}</h1>
                <p className='weeklyArtist'>{album.artist?.name}</p>
                <p className='metaList'>
                    {album.releaseDate && <span>{album.releaseDate}</span>}
                    {album.user && <span>Picked by {album.user.username}</span>}
                    <Score average={album.averageRating} count={album.ratingCount} showCount />
                </p>
                <Link className='button primary' to={`/albums/${album.album_id}`}>Tracks and ratings</Link>
            </div>
        </section>
    );
}

function Collection({ albums, onOpen }) {
    // kept in the address, so they are still there after going back
    const [params, setParams] = useSearchParams();
    const [filter, setFilter] = useState(params.get('filter') ?? '');
    const [sort, setSort] = useState(sorts[params.get('sort')] ? params.get('sort') : 'added');
    const shown = sorts[sort].sort(albums.filter(album => matches(album, filter)));

    function saveParams(newFilter, newSort) {
        setParams({
            ...(newFilter && { filter: newFilter }),
            ...(newSort !== 'added' && { sort: newSort })
        }, { replace: true });
    }

    return (
        <section aria-labelledby='collection-title'>
            <div className='collectionHeader'>
                <h2 id='collection-title'>
                    All albums <span className='muted'>{albums.length}</span>
                </h2>
                <input
                    type='search'
                    aria-label='Filter albums'
                    placeholder='Title, artist, year or friend'
                    value={filter}
                    onChange={event => {
                        setFilter(event.target.value);
                        saveParams(event.target.value, sort);
                    }}
                />
                <select
                    aria-label='Sort by'
                    value={sort}
                    onChange={event => {
                        setSort(event.target.value);
                        saveParams(filter, event.target.value);
                    }}
                >
                    {Object.entries(sorts).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
                </select>
            </div>
            {shown.length > 0 ? (
                <div className='albumGrid'>
                    {shown.map(album => <AlbumCard key={album.album_id} album={album} onClick={onOpen} />)}
                </div>
            ) : (
                <Empty message={`No albums match “${filter.trim()}”.`} />
            )}
        </section>
    );
}

export default function Home() {
    const { isGuest } = useAuth();
    const { data: albums, error, reload } = useApi('/backend/album');
    const saveScroll = useSavedScroll(albums !== undefined);
    const weeklyAlbum = albums?.find(album => album.isAlbumOfTheWeek);

    return (
        <div className='page'>
            <title>Album of the Week</title>
            {error && <LoadError onRetry={reload}>The albums could not be loaded.</LoadError>}
            {!albums && !error && <Loading />}
            {albums?.length === 0 && (
                <Empty message='There are no albums yet.'>
                    {!isGuest && <Link className='button primary' to='/search'>Add the first album</Link>}
                </Empty>
            )}
            {weeklyAlbum && <WeeklyAlbum album={weeklyAlbum} />}
            {albums?.length > 0 && <Collection albums={albums} onOpen={saveScroll} />}
        </div>
    );
}
