import { Link } from 'react-router';
import Card from 'react-bootstrap/Card';
import Header from './components/albumheader';

import './styles/album.css';

export default function SelectableAlbum({ album, addAlbum = false }) {
    const path = addAlbum ? '/addalbum' : `/albums/${album.album_id}`;

    return (
        <Link to={path} state={{ album }}>
            <Card bg='dark' text='light' border='light' className='sel-album mb-3'>
                <Header album={album} albumClass='selectable' />
            </Card>
        </Link>
    );
}
