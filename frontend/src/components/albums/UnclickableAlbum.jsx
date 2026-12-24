import Album from './albumtile';

import '../../styles/unclickable.css';

export default function UnclickableAlbum({ album, showBody, showStars }) {
    return (
        <div className='main'>
            <Album showBody={showBody} album={album} showStars={showStars} />
        </div>
    );
}
