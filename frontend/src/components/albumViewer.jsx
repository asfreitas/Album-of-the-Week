import { useParams } from 'react-router';
import Album from './albums/albumtile';
import { useApi } from '../hooks/useApi';

import '../styles/albumview.css';

export default function AlbumViewer({ isWeeklyAlbum = false }) {
    const { albumId } = useParams();
    const album = useApi('/backend/album/' + (isWeeklyAlbum ? 'getWeeklyAlbum' : albumId));

    return (
        <div className='albumView'>
            {album && (
                <>
                    <title>{album.title}</title>
                    <Album key={album.album_id} showBody showStars album={album} />
                </>
            )}
        </div>
    );
}
