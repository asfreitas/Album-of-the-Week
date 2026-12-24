import { Link } from 'react-router';
import Cover from './cover';
import { Score } from './stars';

import '../styles/albumCard.css';

export default function AlbumCard({ album, to = `/albums/${album.album_id}`, state, showYear = true, onClick }) {
    return (
        <Link className='albumCard' to={to} state={state} onClick={onClick}>
            <Cover album={album} lazy />
            <span className='albumCardTitle' title={album.title}>{album.title}</span>
            <span className='albumCardArtist' title={album.artist?.name}>{album.artist?.name}</span>
            <span className='albumCardInfo'>
                {showYear && album.releaseDate && <span>{album.releaseDate}</span>}
                <Score average={album.averageRating} count={album.ratingCount} />
            </span>
        </Link>
    );
}
