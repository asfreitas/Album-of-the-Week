import Card from 'react-bootstrap/Card';

export default function Header({ album, albumClass }) {
    // saved albums have an artist object, search results only have the name
    const artistName = album.artist?.name ?? album.artist;

    return (
        <>
            <Card.Title className={`artistInfo ${albumClass}`}>
                <h3>{album.title}</h3>
                <h6>{artistName}</h6>
            </Card.Title>
            <Card.Img className={albumClass} variant='top' src={album.cover} alt={`${album.title} cover`} />
        </>
    );
}
