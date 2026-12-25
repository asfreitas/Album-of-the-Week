import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import Cover from './cover';
import Disc from './disc';
import ItemCard from './itemCard';
import RevealRatings from './revealRatings';
import { RatingList, Score } from './stars';
import { Empty, LoadError, Loading } from './status';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../hooks/useAuth';
import { useSavedScroll } from '../hooks/useScroll';

import '../styles/home.css';

// While ratings are hidden there is no average, only possibly the own rating.
// The album or movie of the week has no score yet, so it comes last.
const getScore = (kind, item) => (item[kind.weeklyField] ? -1 : item.averageRating ?? item.ratings[0]?.rating ?? -1);

// The backend returns the oldest addition first
const sorts = {
    added: { label: 'Recently added', sort: items => items.toReversed() },
    year: { label: 'Release year', sort: items => items.toSorted((a, b) => a.releaseDate - b.releaseDate) },
    rating: {
        label: 'Highest rated',
        sort: (items, kind) => items.toSorted((a, b) => getScore(kind, b) - getScore(kind, a))
    }
};

function matches(kind, item, filter) {
    return [item.title, kind.getCreator(item), item.user?.username, item.releaseDate]
        .some(text => text?.toLowerCase().includes(filter.trim().toLowerCase()));
}

function Weekly({ kind, item, onReveal }) {
    const path = kind.paths.item(item[kind.idField]);
    const creator = kind.getCreator(item);

    return (
        <section className={`weekly ${kind.name}`} aria-labelledby='weekly-title'>
            <Link className='sleeve' to={path} tabIndex={-1} aria-hidden='true'>
                <Disc kind={kind} />
                <Cover kind={kind} item={item} />
            </Link>
            <div className='weeklyInfo'>
                <p className='weeklyLabel'>{kind.weeklyLabel}</p>
                <h1 id='weekly-title'>{item.title}</h1>
                {creator && <p className='weeklyCreator'>{kind.creatorPrefix}{creator}</p>}
                <p className='metaList'>
                    {item.releaseDate && <span>{item.releaseDate}</span>}
                    {item.user && <span>Picked by {item.user.username}</span>}
                    <Score average={item.averageRating} count={item.ratingCount} showCount />
                </p>
                {item.ratings.length > 0 && <RatingList className='weeklyRatings' ratings={item.ratings} />}
                {item.hiddenRatings > 0 && <RevealRatings kind={kind} item={item} onReveal={onReveal} />}
                <Link className='button primary' to={path}>{kind.openLabel}</Link>
            </div>
        </section>
    );
}

function Collection({ kind, items, onOpen }) {
    // kept in the address, so they are still there after going back
    const [params, setParams] = useSearchParams();
    const [filter, setFilter] = useState(params.get('filter') ?? '');
    const [sort, setSort] = useState(sorts[params.get('sort')] ? params.get('sort') : 'added');
    const shown = sorts[sort].sort(items.filter(item => matches(kind, item, filter)), kind);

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
                    All {kind.plural} <span className='muted'>{items.length}</span>
                </h2>
                <input
                    type='search'
                    aria-label={`Filter ${kind.plural}`}
                    placeholder={kind.filterPlaceholder}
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
                <div className='itemGrid'>
                    {shown.map(item => <ItemCard key={item[kind.idField]} kind={kind} item={item} onClick={onOpen} />)}
                </div>
            ) : (
                <Empty message={`No ${kind.plural} match “${filter.trim()}”.`} />
            )}
        </section>
    );
}

export default function Home({ kind }) {
    const { isGuest } = useAuth();
    const { data, error, reload } = useApi(kind.api.all);
    const [revealed, setRevealed] = useState(null);
    const items = data?.map(item => (item[kind.idField] === revealed?.[kind.idField] ? revealed : item));
    const saveScroll = useSavedScroll(items !== undefined);
    const weekly = items?.find(item => item[kind.weeklyField]);

    return (
        <div className='page'>
            <title>{kind.title}</title>
            {error && <LoadError onRetry={reload}>The {kind.plural} could not be loaded.</LoadError>}
            {!items && !error && <Loading />}
            {items?.length === 0 && (
                <Empty message={`There are no ${kind.plural} yet.`}>
                    {!isGuest && <Link className='button primary' to={kind.paths.search}>Add the first {kind.name}</Link>}
                </Empty>
            )}
            {weekly && <Weekly kind={kind} item={weekly} onReveal={setRevealed} />}
            {items?.length > 0 && <Collection kind={kind} items={items} onOpen={saveScroll} />}
        </div>
    );
}
