import { useState } from 'react';
import Card from 'react-bootstrap/Card';
import noCover from '../../../assets/no-cover.svg';

function Cover({ src, title, className }) {
    const [failed, setFailed] = useState(false);

    return (
        <Card.Img
            className={className}
            variant='top'
            src={src && !failed ? src : noCover}
            alt={`${title} cover`}
            onError={() => setFailed(true)}
        />
    );
}

export default function Header({ album, albumClass }) {
    return (
        <>
            <Card.Title className={`artistInfo ${albumClass}`}>
                <h3>{album.title}</h3>
                <h6>{album.artist?.name}</h6>
            </Card.Title>
            <Cover key={album.cover} src={album.cover} title={album.title} className={albumClass} />
        </>
    );
}
