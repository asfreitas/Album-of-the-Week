import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faThumbsUp } from '@fortawesome/free-solid-svg-icons';
import Toast from 'react-bootstrap/Toast';

import '../styles/thumbs.css';

const nameList = new Intl.ListFormat('en-US', { type: 'conjunction' });

export function ThumbsUp({ selected }) {
    return (
        <FontAwesomeIcon
            className={`thumb up ${selected ? 'selected' : ''}`}
            icon={faThumbsUp}
        />
    );
}

export function Likes({ likes, show }) {
    if (likes.length === 0) {
        return null;
    }

    return (
        <Toast className='toasts' show={show}>
            <Toast.Body className='bodys'>
                {nameList.format(likes.map(like => like.username))} liked this song
            </Toast.Body>
        </Toast>
    );
}
