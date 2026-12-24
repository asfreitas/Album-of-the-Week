import { useState } from 'react';
import { Navigate } from 'react-router';
import PasswordForm from './passwordForm';
import { postData } from '../helpers/fetch';
import { useAuth } from '../hooks/useAuth';

import '../styles/account.css';

export default function Account() {
    const { user, isGuest } = useAuth();
    const [saved, setSaved] = useState(false);

    // guests share an account
    if (isGuest) {
        return <Navigate to='/' replace />;
    }

    async function changePassword({ password, currentPassword }) {
        await postData('/backend/auth/change-password', { password, currentPassword });
        setSaved(true);
    }

    return (
        <div className='page accountPage'>
            <title>Your account</title>
            <h1>Your account</h1>
            <p className='muted'>Logged in as {user.username}</p>
            <h2>Change password</h2>
            {saved ? (
                <p role='status'>Your password is changed. You were logged out on your other devices.</p>
            ) : (
                <PasswordForm
                    username={user.username}
                    asksCurrent
                    onSave={changePassword}
                    getMessage={error => error.status === 403 ? 'Your current password isn\'t right.' : null}
                />
            )}
        </div>
    );
}
