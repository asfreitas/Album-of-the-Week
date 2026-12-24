import { useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faStar } from '@fortawesome/free-solid-svg-icons';

import './styles/stars.css';

export default function StarRating({ value = 0, starsCount = 5, size, allowEditing = false, onRate }) {
    const [savedCount, setSavedCount] = useState(value);
    const [shownCount, setShownCount] = useState(value);
    // after a click the stars stop following the mouse until they are clicked again
    const [locked, setLocked] = useState(false);

    function handleMouseDown(count) {
        if (locked) {
            setShownCount(0);
        }
        else {
            setShownCount(count);
            setSavedCount(count);
            onRate(count);
        }
        setLocked(!locked);
    }

    function handlePreview(count) {
        if (!locked) {
            setShownCount(count);
        }
    }

    return (
        <div>
            {Array.from({ length: starsCount }, (_, index) => {
                const count = index + 1;
                const handlers = allowEditing && {
                    onMouseDown: () => handleMouseDown(count),
                    onMouseEnter: () => handlePreview(count),
                    onMouseLeave: () => handlePreview(savedCount)
                };

                return (
                    <FontAwesomeIcon
                        key={count}
                        className={`star ${shownCount >= count ? 'highlighted' : ''}`}
                        size={size}
                        icon={faStar}
                        {...handlers}
                    />
                );
            })}
        </div>
    );
}
