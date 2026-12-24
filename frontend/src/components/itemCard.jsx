import { Link } from 'react-router';
import Cover from './cover';
import { Score } from './stars';

import '../styles/itemCard.css';

// Only the own rating, if the others are hidden
function getRatingsText({ ratings, hiddenRatings }) {
    return [
        ...ratings.map(rating => `${rating.user.username} ${rating.rating}`),
        hiddenRatings > 0 && `${hiddenRatings} hidden`
    ].filter(Boolean).join(', ');
}

export default function ItemCard({ kind, item, to = kind.paths.item(item[kind.idField]), state, showYear = true, onClick }) {
    const creator = kind.getCreator(item);

    return (
        <Link className='itemCard' to={to} state={state} onClick={onClick}>
            <Cover kind={kind} item={item} lazy />
            <span className='itemCardTitle' title={item.title}>{item.title}</span>
            {creator && <span className='itemCardCreator' title={creator}>{creator}</span>}
            <span className='itemCardInfo'>
                {showYear && item.releaseDate && <span>{item.releaseDate}</span>}
                <Score average={item.averageRating} count={item.ratingCount} />
            </span>
            {/* search results have no ratings */}
            {item.ratingCount > 0 && <span className='itemCardRatings'>{getRatingsText(item)}</span>}
        </Link>
    );
}
