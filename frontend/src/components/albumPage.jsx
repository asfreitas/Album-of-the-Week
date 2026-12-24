import { useState } from 'react';
import { Link, useParams } from 'react-router';
import Cover from './cover';
import { Score, StarPicker, Stars } from './stars';
import { Empty, LoadError, Loading } from './status';
import TrackList from './tracks';
import { postData } from '../helpers/fetch';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../hooks/useAuth';

import '../styles/albumPage.css';

function Ratings({ ratings, onRate }) {
    const { user, isGuest } = useAuth();
    const isMine = rating => rating.user.username === user.username;
    const others = ratings.filter(rating => !isMine(rating));

    return (
        <section className='ratings' aria-label='Ratings'>
            {!isGuest && <StarPicker value={ratings.find(isMine)?.rating} onChange={onRate} />}
            {others.length > 0 ? (
                <ul className='otherRatings'>
                    {others.map(rating => (
                        <li key={rating._id}>
                            <span>{rating.user.username}</span>
                            <Stars value={rating.rating} />
                        </li>
                    ))}
                </ul>
            ) : (
                <p className='muted'>{isGuest ? 'Nobody has rated this yet.' : 'Nobody else has rated this yet.'}</p>
            )}
        </section>
    );
}

function Album({ album }) {
    const { user } = useAuth();
    const [ratings, setRatings] = useState(album.ratings);
    const [tracks, setTracks] = useState(album.tracks);
    const [message, setMessage] = useState('');
    const average = ratings.reduce((sum, { rating }) => sum + rating, 0) / ratings.length;

    // Shows the change right away, and undoes it if it can't be saved
    async function save(path, body, undo) {
        setMessage('');
        try {
            await postData(path, body);
        }
        catch (error) {
            console.error(error);
            undo();
            setMessage('That wasn\'t saved. Try again in a moment.');
        }
    }

    function handleRate(rating) {
        const others = ratings.filter(({ user: { username } }) => username !== user.username);

        setRatings([...others, { _id: 'mine', user, rating }]);
        save('/backend/ratings/addRating', { album_id: album.album_id, rating }, () => setRatings(ratings));
    }

    function setLiked(trackId, liked) {
        setTracks(current => current.map(track => {
            if (track.track_id !== trackId) {
                return track;
            }
            const others = track.likes.filter(({ username }) => username !== user.username);
            return { ...track, likes: liked ? [...others, user] : others };
        }));
    }

    function handleLike(trackId, liked) {
        setLiked(trackId, liked);
        save(`/backend/album/${liked ? 'likeTrack' : 'unlikeTrack'}`, { trackId }, () => setLiked(trackId, !liked));
    }

    return (
        <article className='page albumPage'>
            <title>{`${album.title} - ${album.artist?.name}`}</title>
            <header className='albumHeader'>
                {album.isAlbumOfTheWeek && <p className='weeklyBadge'>This week&rsquo;s album</p>}
                <h1>{album.title}</h1>
                <p className='albumArtist'>{album.artist?.name}</p>
                <p className='metaList'>
                    {album.releaseDate && <span>{album.releaseDate}</span>}
                    {album.user && <span>Picked by {album.user.username}</span>}
                    <Score average={average} count={ratings.length} showCount />
                </p>
            </header>
            <Cover album={album} className='albumCover' />
            <Ratings ratings={ratings} onRate={handleRate} />
            <div className='albumTracks'>
                <TrackList tracks={tracks} onLike={handleLike} />
            </div>
            {message && <p className='notice' role='alert'>{message}</p>}
        </article>
    );
}

export default function AlbumPage({ isWeeklyAlbum = false }) {
    const { albumId } = useParams();
    const { data: album, error, reload } = useApi(
        '/backend/album/' + (isWeeklyAlbum ? 'getWeeklyAlbum' : encodeURIComponent(albumId))
    );

    if (album) {
        return <Album key={album.album_id} album={album} />;
    }
    if (error?.status === 404) {
        return (
            <Empty message={isWeeklyAlbum ? 'There is no album of the week yet.' : 'This album doesn\'t exist.'}>
                <Link className='button' to='/'>See all albums</Link>
            </Empty>
        );
    }
    return error ? <LoadError onRetry={reload}>The album could not be loaded.</LoadError> : <Loading />;
}
