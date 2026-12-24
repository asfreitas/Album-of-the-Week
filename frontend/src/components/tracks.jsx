import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faHeart } from '@fortawesome/free-solid-svg-icons';
import { useAuth } from '../hooks/useAuth';
import { formatLength } from '../helpers/time';

import '../styles/tracks.css';

const nameList = new Intl.ListFormat('en-US', { type: 'conjunction' });

function Track({ track, onLike }) {
    const { user, isGuest } = useAuth();
    const names = track.likes.map(like => like.username);
    const liked = names.includes(user.username);

    return (
        <li className='track'>
            <div className='trackText'>
                <span className='trackName'>{track.name}</span>
                {names.length > 0 && <span className='trackLikes'>Liked by {nameList.format(names)}</span>}
            </div>
            {track.length > 0 && <span className='trackLength'>{formatLength(track.length)}</span>}
            {!isGuest && (
                <button
                    type='button'
                    className='likeButton'
                    aria-label={`Like ${track.name}`}
                    aria-pressed={liked}
                    onClick={() => onLike(track.track_id, !liked)}
                >
                    <FontAwesomeIcon icon={faHeart} />
                </button>
            )}
        </li>
    );
}

export default function TrackList({ tracks, onLike }) {
    return (
        <ol className='tracks'>
            {tracks.map(track => <Track key={track.track_id} track={track} onLike={onLike} />)}
        </ol>
    );
}
