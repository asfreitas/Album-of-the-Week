import { useState } from 'react';
import { Likes, ThumbsUp } from './likes';

import '../styles/tracks.css';

function Track({ song, onLike }) {
    const [showLikes, setShowLikes] = useState(false);

    return (
        <li className='tracks'>
            <div className='track'>
                <div className='trackName'>{song.name}</div>
                <div
                    className='like'
                    onClick={() => onLike(song.track_id)}
                    onMouseEnter={() => setShowLikes(true)}
                    onMouseLeave={() => setShowLikes(false)}
                >
                    <ThumbsUp selected={song.likes.length > 0} />
                    <Likes likes={song.likes} show={showLikes} />
                </div>
            </div>
        </li>
    );
}

export default function TrackList({ songs = [], onLike }) {
    return (
        <ul className='list-unstyled'>
            {songs.map(song => (
                <Track key={song.track_id} song={song} onLike={onLike} />
            ))}
        </ul>
    );
}
