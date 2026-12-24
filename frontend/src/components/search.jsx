import { useSearchParams } from 'react-router';
import ItemCard from './itemCard';
import { Empty, LoadError, Loading } from './status';
import { useApi } from '../hooks/useApi';

import '../styles/search.css';

function SearchError({ kind, error, onRetry }) {
    // the server has no key for the service that it searches
    if (error.status === 503) {
        return <Empty message={`Searching ${kind.plural} isn't set up yet. The README explains which key the server needs.`} />;
    }
    return <LoadError onRetry={onRetry}>The search didn&rsquo;t work. {kind.source} may be busy right now.</LoadError>;
}

export default function Search({ kind }) {
    // the search is in the address, so the results are still there after going back
    const [params, setParams] = useSearchParams();
    const query = params.get('q') ?? '';
    const { data: items, error, reload } = useApi(query && kind.api.search(query));

    function handleSubmit(event) {
        event.preventDefault();
        const newQuery = new FormData(event.currentTarget).get('q').trim();

        if (newQuery) {
            setParams({ q: newQuery });
        }
    }

    return (
        <div className='page'>
            <title>{`Add ${kind.oneOf}`}</title>
            <h1>Add {kind.oneOf}</h1>
            <form className='searchForm' role='search' onSubmit={handleSubmit}>
                {/* the key keeps the text the same as the address when going back */}
                <input
                    key={query}
                    type='search'
                    name='q'
                    aria-label={kind.searchPlaceholder}
                    placeholder={kind.searchPlaceholder}
                    defaultValue={query}
                    autoFocus={!query}
                    required
                />
                <button className='button primary'>Search</button>
            </form>
            {query && !items && !error && <Loading>Searching {kind.source}</Loading>}
            {error && <SearchError kind={kind} error={error} onRetry={reload} />}
            {items?.length === 0 && <Empty message={`Nothing found for “${query}”. ${kind.searchTip}`} />}
            {items?.length > 0 && (
                <div className='itemGrid'>
                    {items.map(item => (
                        <ItemCard key={item[kind.idField]} kind={kind} item={item} to={kind.paths.add} state={{ item }} />
                    ))}
                </div>
            )}
        </div>
    );
}
