import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import Cover from './cover';
import { LoadError, Loading } from './status';
import { postData } from '../helpers/fetch';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../hooks/useAuth';

import '../styles/addalbum.css';

function AddAlbumForm({ album }) {
    const navigate = useNavigate();
    const { user: currentUser } = useAuth();
    const { data: users, error, reload } = useApi('/backend/users/getUsernames');
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState('');

    async function handleSubmit(event) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setSaving(true);
        setMessage('');

        try {
            const saved = await postData('/backend/album/add', {
                album_id: album.album_id,
                user: form.get('pickedBy'),
                isAlbumOfTheWeek: form.has('isAlbumOfTheWeek')
            });
            navigate(`/albums/${saved.album_id}`, { replace: true });
        }
        catch (error) {
            console.error(error);
            setMessage(error.status === 403
                ? 'Guests can\'t add albums.'
                : 'The album wasn\'t added. Try again in a moment.');
            setSaving(false);
        }
    }

    if (error) {
        return <LoadError onRetry={reload}>The list of friends could not be loaded.</LoadError>;
    }
    if (!users) {
        return <Loading />;
    }

    return (
        <form className='form' onSubmit={handleSubmit}>
            <div className='field'>
                <label htmlFor='pickedBy'>Picked by</label>
                <select id='pickedBy' name='pickedBy' defaultValue={currentUser.username}>
                    {users.filter(user => user.username !== 'guest').map(user => (
                        <option key={user._id} value={user.username}>{user.username}</option>
                    ))}
                </select>
            </div>
            <label className='checkbox'>
                <input type='checkbox' name='isAlbumOfTheWeek' />
                <span>
                    Make this the album of the week
                    <span className='hint'>It takes the place of the current one.</span>
                </span>
            </label>
            {message && <p className='formError' role='alert'>{message}</p>}
            <button className='button primary' disabled={saving}>
                {saving ? 'Adding album…' : 'Add album'}
            </button>
        </form>
    );
}

export default function AddAlbum() {
    const album = useLocation().state?.album;

    // the album comes from the search page, so there is nothing to add without it
    if (!album) {
        return <Navigate to='/search' replace />;
    }

    return (
        <div className='page addAlbum'>
            <title>{`Add ${album.title}`}</title>
            <Cover album={album} />
            <div>
                <h1>{album.title}</h1>
                <p className='metaList'>
                    <span>{album.artist?.name}</span>
                    {album.releaseDate && <span>{album.releaseDate}</span>}
                </p>
                <AddAlbumForm album={album} />
            </div>
        </div>
    );
}
