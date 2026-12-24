import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { useCookies } from 'react-cookie';
import Form from 'react-bootstrap/Form';
import Button from 'react-bootstrap/Button';
import Album from './albums/albumtile';
import { API_URL } from '../config';
import { insertAlbum } from '../helpers/albumHelper';
import { useApi } from '../hooks/useApi';
import { useCurrentUser } from '../hooks/useCurrentUser';

import './albums/styles/album.css';
import '../styles/addalbum.css';

function AddAlbumForm({ album }) {
    const navigate = useNavigate();
    const currentUser = useCurrentUser();
    const [cookies] = useCookies(['token']);
    const users = useApi('/backend/users/getUsernames');
    const [selectedName, setSelectedName] = useState();
    const [isAlbumOfTheWeek, setIsAlbumOfTheWeek] = useState(false);
    const [date] = useState(() => new Date());

    if (!users) {
        return null;
    }

    const name = selectedName ?? users[0]?.username;

    async function handleSubmit(event) {
        event.preventDefault();
        await insertAlbum(API_URL + '/backend/album/add', cookies.token, {
            ...album,
            user: name,
            isAlbumOfTheWeek,
            date,
            currentuser: currentUser
        });
        navigate(`/albums/${album.album_id}`, { replace: true });
    }

    return (
        <Form onSubmit={handleSubmit}>
            <Form.Group controlId='pickedBy'>
                <Form.Label>Who picked this album?</Form.Label>
                <Form.Select
                    name='name'
                    value={name}
                    onChange={event => setSelectedName(event.target.value)}
                >
                    {users.map(user => (
                        <option key={user._id} value={user.username}>{user.username}</option>
                    ))}
                </Form.Select>
            </Form.Group>
            <Form.Check
                id='isAlbumOfTheWeek'
                className='checkBox'
                name='isAlbumOfTheWeek'
                label='This is the album of the week'
                checked={isAlbumOfTheWeek}
                onChange={event => setIsAlbumOfTheWeek(event.target.checked)}
            />
            <Button variant='primary' type='submit'>
                Submit
            </Button>
        </Form>
    );
}

export default function AddAlbum() {
    const album = useLocation().state?.album;

    // the album comes from the search page, so there is nothing to add without it
    if (!album) {
        return <Navigate to='/search' replace />;
    }

    return (
        <>
            <title>{`Add ${album.title} to the List`}</title>
            <Album showBody={false} showStars={false} album={album} />
            <div className='mainForm'>
                <AddAlbumForm album={album} />
            </div>
        </>
    );
}
