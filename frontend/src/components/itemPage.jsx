import { useState } from 'react';
import { Link, useParams } from 'react-router';
import Cover from './cover';
import MovieDetails from './movieDetails';
import RevealRatings from './revealRatings';
import { RatingList, Score, StarPicker } from './stars';
import { Empty, LoadError, Loading } from './status';
import TrackList from './tracks';
import { postData } from '../helpers/fetch';
import { formatRuntime } from '../helpers/time';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../hooks/useAuth';

import '../styles/itemPage.css';

function Ratings({ ratings, onRate, children }) {
    const { user, isGuest } = useAuth();
    const isMine = rating => rating.user.username === user.username;
    const others = ratings.filter(rating => !isMine(rating));

    return (
        <section className='ratings' aria-label='Ratings'>
            {!isGuest && <StarPicker value={ratings.find(isMine)?.rating} onChange={onRate} />}
            {children}
            {!children && others.length > 0 && <RatingList className='otherRatings' ratings={others} />}
            {!children && others.length === 0 && (
                <p className='muted'>{isGuest ? 'Nobody has rated this yet.' : 'Nobody else has rated this yet.'}</p>
            )}
        </section>
    );
}

function Item({ kind, item }) {
    const { user } = useAuth();
    const [ratings, setRatings] = useState(item.ratings);
    const [isHidden, setIsHidden] = useState(item.hiddenRatings > 0);
    const [message, setMessage] = useState('');
    // calculated here, so it changes right away when rating
    const average = isHidden || item[kind.weeklyField]
        ? null
        : ratings.reduce((sum, { rating }) => sum + rating, 0) / ratings.length;
    const creator = kind.getCreator(item);

    // For changes that are shown right away. Undoes them if they can't be saved.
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
        save(kind.api.rate, { [kind.idField]: item[kind.idField], rating }, () => setRatings(ratings));
    }

    function handleReveal(revealed) {
        setRatings(revealed.ratings);
        setIsHidden(false);
    }

    return (
        <article className={`page itemPage ${kind.name}`}>
            <title>{[item.title, creator].filter(Boolean).join(' - ')}</title>
            <header className='itemHeader'>
                {item[kind.weeklyField] && <p className='weeklyBadge'>This week&rsquo;s {kind.name}</p>}
                <h1>{item.title}</h1>
                {creator && <p className='itemCreator'>{kind.creatorPrefix}{creator}</p>}
                <p className='metaList'>
                    {item.releaseDate && <span>{item.releaseDate}</span>}
                    {item.runtime > 0 && <span>{formatRuntime(item.runtime)}</span>}
                    {item.user && <span>Picked by {item.user.username}</span>}
                    <Score average={average} count={ratings.length} showCount />
                </p>
            </header>
            <Cover kind={kind} item={item} className='itemCover' />
            <Ratings ratings={ratings} onRate={handleRate}>
                {isHidden && <RevealRatings kind={kind} item={item} onReveal={handleReveal} />}
            </Ratings>
            <div className='itemDetails'>
                {kind.name === 'movie' ? <MovieDetails movie={item} /> : <TrackList album={item} onSave={save} />}
            </div>
            {message && <p className='notice' role='alert'>{message}</p>}
        </article>
    );
}

export default function ItemPage({ kind, isWeekly = false }) {
    const { id } = useParams();
    const { data: item, error, reload } = useApi(isWeekly ? kind.api.weekly : kind.api.item(id));

    if (item) {
        return <Item key={item[kind.idField]} kind={kind} item={item} />;
    }
    if (error?.status === 404) {
        return (
            <Empty message={isWeekly ? `There is no ${kind.name} of the week yet.` : `This ${kind.name} doesn't exist.`}>
                <Link className='button' to={kind.paths.home}>See all {kind.plural}</Link>
            </Empty>
        );
    }
    return error ? <LoadError onRetry={reload}>The {kind.name} could not be loaded.</LoadError> : <Loading />;
}
