import { useState } from 'react';

const MIN_LENGTH = 8; // the backend checks this too, in auth.js

// onSave gets { username, password, currentPassword }. getMessage turns its error into a text.
export default function PasswordForm({ username, asksUsername, asksCurrent, onSave, getMessage }) {
    const [message, setMessage] = useState('');
    const [saving, setSaving] = useState(false);

    async function handleSubmit(event) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);

        if (form.get('password') !== form.get('repeated')) {
            setMessage('The new passwords are not the same.');
            return;
        }
        setSaving(true);
        setMessage('');

        try {
            await onSave(Object.fromEntries(form));
        }
        catch (error) {
            console.error(error);
            setMessage(getMessage(error) ?? 'Your password wasn\'t changed. Try again in a moment.');
            setSaving(false);
        }
    }

    return (
        <form className='form' onSubmit={handleSubmit}>
            {asksUsername ? (
                <div className='field'>
                    <label htmlFor='username'>Username</label>
                    <input
                        id='username' name='username' autoComplete='username' autoCapitalize='none'
                        defaultValue={username} autoFocus={!username} required
                    />
                </div>
            ) : (
                // tells password managers which account to update
                <input name='username' autoComplete='username' value={username} readOnly hidden />
            )}
            {asksCurrent && (
                <div className='field'>
                    <label htmlFor='currentPassword'>Current password</label>
                    <input id='currentPassword' name='currentPassword' type='password' autoComplete='current-password' required />
                </div>
            )}
            <div className='field'>
                <label htmlFor='password'>New password</label>
                <input
                    id='password' name='password' type='password' autoComplete='new-password'
                    minLength={MIN_LENGTH} aria-describedby='passwordHint'
                    autoFocus={Boolean(asksUsername && username)} required
                />
                <span className='muted' id='passwordHint'>At least {MIN_LENGTH} characters</span>
            </div>
            <div className='field'>
                <label htmlFor='repeated'>Repeat new password</label>
                <input id='repeated' name='repeated' type='password' autoComplete='new-password' required />
            </div>
            {message && <p className='formError' role='alert'>{message}</p>}
            <button className='button primary' disabled={saving}>
                {saving ? 'Saving…' : 'Save new password'}
            </button>
        </form>
    );
}
