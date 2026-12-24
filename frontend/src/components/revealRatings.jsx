import { useState } from 'react';
import { postData } from '../helpers/fetch';

import '../styles/revealRatings.css';

// Shown while the ratings of others are hidden. onReveal gets the item with all of its ratings.
export default function RevealRatings({ kind, item, onReveal }) {
    const [loading, setLoading] = useState(false);
    const [failed, setFailed] = useState(false);
    const count = item.hiddenRatings;

    async function reveal() {
        setLoading(true);
        setFailed(false);

        try {
            onReveal(await postData(kind.api.reveal, { [kind.idField]: item[kind.idField] }));
        }
        catch (error) {
            console.error(error);
            setFailed(true);
            setLoading(false);
        }
    }

    return (
        <div className='revealRatings'>
            <p className='muted'>{count === 1 ? '1 rating is hidden' : `${count} ratings are hidden`}</p>
            <button type='button' className='button' disabled={loading} onClick={reveal}>
                {loading ? 'Revealing…' : 'Reveal ratings'}
            </button>
            {failed && <p className='formError' role='alert'>That didn&apos;t work. Try again in a moment.</p>}
        </div>
    );
}
