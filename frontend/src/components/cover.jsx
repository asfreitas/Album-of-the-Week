import { useState } from 'react';

function Image({ kind, item, className, lazy }) {
    const [failed, setFailed] = useState(false);

    return (
        <img
            className={`cover ${kind.name === 'movie' ? 'poster' : ''} ${className}`}
            src={item.cover && !failed ? item.cover : kind.noImage}
            alt={`${item.title} ${kind.name === 'movie' ? 'poster' : 'cover'}`}
            loading={lazy ? 'lazy' : 'eager'}
            onError={() => setFailed(true)}
        />
    );
}

// Shows a placeholder when there is no image or it can't be loaded
export default function Cover({ kind, item, className = '', lazy = false }) {
    // the key makes it try again when the image changes
    return <Image key={item.cover} kind={kind} item={item} className={className} lazy={lazy} />;
}
