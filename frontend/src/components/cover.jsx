import { useState } from 'react';
import noCover from '../assets/no-cover.svg';

function Image({ album, className, lazy }) {
    const [failed, setFailed] = useState(false);

    return (
        <img
            className={`cover ${className}`}
            src={album.cover && !failed ? album.cover : noCover}
            alt={`${album.title} cover`}
            loading={lazy ? 'lazy' : 'eager'}
            onError={() => setFailed(true)}
        />
    );
}

// Shows a placeholder when there is no cover or it can't be loaded
export default function Cover({ album, className = '', lazy = false }) {
    // the key makes it try again when the cover changes
    return <Image key={album.cover} album={album} className={className} lazy={lazy} />;
}
