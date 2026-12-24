import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import Alert from 'react-bootstrap/Alert';
import Form from 'react-bootstrap/Form';
import Button from 'react-bootstrap/Button';
import Album from './albums/albumtile';
import { API_URL } from '../config';
import { postData } from '../helpers/fetch';
import { useApi } from '../hooks/useApi';
import { useCurrentUser } from '../hooks/useCurrentUser';

import './albums/styles/album.css';
import '../styles/addalbum.css';

function AddAlbumForm({ album }) {
    const navigate = useNavigate();
    const currentUser = useCurrentUser();
    const users = useApi('/backend/users/getUsernames');
    const [selectedName, setSelectedName] = useState();
    const [isAlbumOfTheWeek, setIsAlbumOfTheWeek] = useState(false);
    const [saving, setSaving] = useState(false);
    const [failed, setFailed] = useState(false);

    if (!users) {
        return null;
    }

    const name = selectedName ?? users[0]?.username;

    async function handleSubmit(event) {
        event.preventDefault();
        setSaving(true);
        setFailed(false);

        try {
            const saved = await postData(API_URL + '/backend/album/add', undefined, {
                album_id: album.album_id,
                user: name,
                isAlbumOfTheWeek,
                currentuser: currentUser
            });
            navigate(`/albums/${saved.album_id}`, { replace: true });
        }
        catch (error) {
            console.error(error);
            setFailed(true);
            setSaving(false);
        }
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
            <Button variant='primary' type='submit' disabled={saving}>
                {saving ? 'Adding...' : 'Submit'}
            </Button>
            {failed && (
                <Alert variant='danger' className='mt-3'>
                    {currentUser ? 'The album could not be added, please try again' : 'You need to log in to add albums'}
                </Alert>
            )}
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
