import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faStar } from '@fortawesome/free-solid-svg-icons';

import '../styles/stars.css';

const STARS = [1, 2, 3, 4, 5];
const plural = count => (count === 1 ? '1 star' : `${count} stars`);
const getClass = filled => `star ${filled ? 'filled' : ''}`;

export function Stars({ value }) {
    return (
        <span className='stars' role='img' aria-label={`${value} out of 5 stars`}>
            {STARS.map(count => (
                <FontAwesomeIcon key={count} className={getClass(count <= value)} icon={faStar} />
            ))}
        </span>
    );
}

// Radio buttons that look like stars, so they also work with a keyboard
export function StarPicker({ value = 0, onChange }) {
    return (
        <fieldset className='starPicker'>
            <legend>Your rating</legend>
            {STARS.map(count => (
                <label key={count} className={getClass(count <= value)}>
                    <input
                        type='radio'
                        name='rating'
                        className='visuallyHidden'
                        aria-label={plural(count)}
                        checked={count === value}
                        onChange={() => onChange(count)}
                    />
                    <FontAwesomeIcon icon={faStar} />
                </label>
            ))}
        </fieldset>
    );
}

// Who gave how many stars
export function RatingList({ ratings, className }) {
    return (
        <ul className={className}>
            {ratings.map(rating => (
                <li key={rating._id}>
                    <span>{rating.user.username}</span>
                    <Stars value={rating.rating} />
                </li>
            ))}
        </ul>
    );
}

// The average of all ratings. Shows nothing when there are none, while some are hidden,
// or for the album or movie of the week.
export function Score({ average, count, showCount = false }) {
    if (!count || average === null) {
        return null;
    }

    return (
        <span className='score'>
            <FontAwesomeIcon className='star filled' icon={faStar} />
            <span className='visuallyHidden'>Rated </span>
            {average.toFixed(1)}
            {showCount && <span className='muted'> from {count === 1 ? '1 rating' : `${count} ratings`}</span>}
        </span>
    );
}
