import { Fragment } from 'react';
import StarRating from './stars';
import { useCurrentUser } from '../../../hooks/useCurrentUser';

export default function Ratings({ ratings, onRate }) {
    const user = useCurrentUser();

    if (!user) {
        return null;
    }

    const userRatings = ratings.filter(rating => rating.user);
    const myRating = userRatings.find(rating => rating.user.username === user.username);
    const otherRatings = userRatings.filter(rating => rating.user.username !== user.username);

    return (
        <>
            <StarRating allowEditing value={myRating?.rating} size='2x' onRate={onRate} />
            {otherRatings.map(rating => (
                <Fragment key={rating._id}>
                    <h6>{rating.user.username}</h6>
                    <StarRating value={rating.rating} size='lg' />
                </Fragment>
            ))}
        </>
    );
}
