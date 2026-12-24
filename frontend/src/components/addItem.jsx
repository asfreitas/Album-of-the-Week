import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import Cover from './cover';
import { LoadError, Loading } from './status';
import { postData } from '../helpers/fetch';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../hooks/useAuth';

import '../styles/addItem.css';

function AddForm({ kind, item }) {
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
            const saved = await postData(kind.api.add, {
                [kind.idField]: item[kind.idField],
                user: form.get('pickedBy'),
                [kind.weeklyField]: form.has('isWeekly')
            });
            navigate(kind.paths.item(saved[kind.idField]), { replace: true });
        }
        catch (error) {
            console.error(error);
            setMessage(error.status === 403
                ? `Guests can't add ${kind.plural}.`
                : `The ${kind.name} wasn't added. Try again in a moment.`);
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
                <input type='checkbox' name='isWeekly' />
                <span>
                    Make this the {kind.name} of the week
                    <span className='hint'>It takes the place of the current one.</span>
                </span>
            </label>
            {message && <p className='formError' role='alert'>{message}</p>}
            <button className='button primary' disabled={saving}>
                {saving ? `Adding ${kind.name}…` : `Add ${kind.name}`}
            </button>
        </form>
    );
}

export default function AddItem({ kind }) {
    const item = useLocation().state?.item;

    // the item comes from the search page, so there is nothing to add without it
    if (!item) {
        return <Navigate to={kind.paths.search} replace />;
    }
    const creator = kind.getCreator(item);

    return (
        <div className={`page addItem ${kind.name}`}>
            <title>{`Add ${item.title}`}</title>
            <Cover kind={kind} item={item} />
            <div>
                <h1>{item.title}</h1>
                <p className='metaList'>
                    {creator && <span>{creator}</span>}
                    {item.releaseDate && <span>{item.releaseDate}</span>}
                </p>
                <AddForm kind={kind} item={item} />
            </div>
        </div>
    );
}
