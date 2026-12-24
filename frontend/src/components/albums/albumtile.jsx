import { useState } from 'react';
import Card from 'react-bootstrap/Card';
import Container from 'react-bootstrap/Container';
import Row from 'react-bootstrap/Row';
import Col from 'react-bootstrap/Col';
import AlbumInfo from './components/albuminfo';
import Header from './components/albumheader';
import Ratings from './components/ratings';
import TrackList from './components/tracks';
import { API_URL } from '../../config';
import { postData } from '../../helpers/fetch';
import { useCurrentUser } from '../../hooks/useCurrentUser';

import './styles/album.css';

function Body({ album, showStars, onRate, onLike }) {
    return (
        <Container fluid>
            <Row className='justify-content-sm-center' xs={1} lg={2}>
                <Col className='ratings'>
                    {showStars && <Ratings ratings={album.ratings} onRate={onRate} />}
                    <hr className='mt-3' />
                    <AlbumInfo user={album.user} date={album.releaseDate} />
                    <hr />
                </Col>
                <Col className='albumInfo' />
            </Row>
            <Row className='ratings'>
                <Card.Body className='tracks'>
                    <TrackList songs={album.tracks} onLike={onLike} />
                </Card.Body>
            </Row>
        </Container>
    );
}

export default function Album({ album, showBody = false, showStars = false }) {
    const user = useCurrentUser();
    const [tracks, setTracks] = useState(album.tracks);

    function handleRate(rating) {
        const myRating = album.ratings.find(({ user: rater }) => rater?.username === user.username);

        postData(API_URL + '/backend/ratings/addRating', undefined, {
            username: user.username,
            album_id: album.album_id,
            rating,
            ...(myRating && { _id: myRating._id })
        });
    }

    function handleLike(trackId) {
        if (!user || user.username === 'guest') {
            return;
        }
        const { username } = user;

        postData(API_URL + '/backend/album/likeTrack', undefined, { trackId, user: username });
        setTracks(current => current.map(track => {
            const alreadyLiked = track.likes.some(like => like.username === username);

            return track.track_id === trackId && !alreadyLiked
                ? { ...track, likes: [...track.likes, { username }] }
                : track;
        }));
    }

    return (
        <Card bg='dark' text='light' border='light' className='album unClickable mx-auto'>
            <Header album={album} albumClass='unClickable' />
            {showBody && (
                <Body
                    album={{ ...album, tracks }}
                    showStars={showStars}
                    onRate={handleRate}
                    onLike={handleLike}
                />
            )}
        </Card>
    );
}
