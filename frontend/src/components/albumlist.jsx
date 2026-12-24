import CardGroup from 'react-bootstrap/CardGroup';
import SelectableAlbum from './albums/selAlbum';
import { useApi } from '../hooks/useApi';

import '../styles/albumgrid.css';
import './albums/styles/album.css';

function getPath(currentYear, year) {
    if (!currentYear) {
        return '/backend/album';
    }
    return '/backend/album/year' + (year ? `?year=${year}` : '');
}

export default function AlbumList({ currentYear = false, year }) {
    const albums = useApi(getPath(currentYear, year));

    return (
        <>
            {!currentYear && <title>Albums</title>}
            {albums && (
                <CardGroup className='AlbumGrid align-content-start'>
                    {albums.map(album => (
                        <SelectableAlbum key={album.album_id} album={album} />
                    ))}
                </CardGroup>
            )}
        </>
    );
}
