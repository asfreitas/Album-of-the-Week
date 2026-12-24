import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import LoginPage, { SITE_NAME } from './loginPage';
import PasswordForm from './passwordForm';
import { postData } from '../helpers/fetch';
import { useAuth } from '../hooks/useAuth';

const isBadLink = error => error.status === 404;

// Opened with a link from "npm run reset-link", also by people who aren't logged in
export default function ResetPassword({ token }) {
    const navigate = useNavigate();
    const { resetPassword } = useAuth();
    const [username, setUsername] = useState(null);
    const [error, setError] = useState(null);

    useEffect(() => {
        let ignore = false;

        postData('/backend/auth/reset-info', { token }).then(
            result => !ignore && setUsername(result.username),
            failure => !ignore && setError(failure)
        );
        return () => { ignore = true; };
    }, [token]);

    async function save({ password }) {
        try {
            await resetPassword(token, password);
        }
        catch (failure) {
            if (isBadLink(failure)) {
                setError(failure);
            }
            throw failure;
        }
        navigate('/', { replace: true });
    }

    function getContent() {
        if (error) {
            return (
                <>
                    <p role='alert'>
                        {isBadLink(error)
                            ? 'This link doesn\'t work anymore. Links work once, for 24 hours. Ask for a new one.'
                            : 'We couldn\'t reach the server. Reload the page to try again.'}
                    </p>
                    <p><Link to='/'>Go to {SITE_NAME}</Link></p>
                </>
            );
        }
        if (!username) {
            return <p role='status'>Checking your link…</p>;
        }
        return (
            <>
                <p>Choose a new password for <strong>{username}</strong>. You&apos;ll be logged out on your other devices.</p>
                <PasswordForm username={username} onSave={save} getMessage={() => null} />
            </>
        );
    }

    return (
        <LoginPage title='New password' heading='New password' className='resetContent'>
            {getContent()}
        </LoginPage>
    );
}
