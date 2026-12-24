import { useState } from 'react';
import LoginPage, { SITE_NAME } from './loginPage';
import PasswordForm from './passwordForm';
import { useAuth } from '../hooks/useAuth';

// For people who were added without a password
function FirstLogin({ username, onBack }) {
    const { setFirstPassword } = useAuth();

    return (
        <LoginPage title='First login' heading='Welcome' className='resetContent'>
            <p>Choose a password for your account. You&apos;ll use it to log in from now on.</p>
            <PasswordForm
                username={username}
                asksUsername
                onSave={form => setFirstPassword(form.username, form.password)}
                getMessage={error => error.status === 404
                    ? 'We don\'t know this username, or it already has a password.'
                    : null}
            />
            <p><button type='button' className='textButton loginSwitch' onClick={onBack}>Back to log in</button></p>
        </LoginPage>
    );
}

export default function Login() {
    const { login } = useAuth();
    const [firstLogin, setFirstLogin] = useState(null); // { username } while choosing a first password
    const [message, setMessage] = useState('');
    const [loggingIn, setLoggingIn] = useState(false);

    async function handleSubmit(event) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setLoggingIn(true);
        setMessage('');

        try {
            await login(form.get('username'), form.get('password'));
        }
        catch (error) {
            setLoggingIn(false);

            if (error.status === 409) {
                setFirstLogin({ username: form.get('username') });
                return;
            }
            console.error(error);
            setMessage(error.status === 401
                ? 'That username and password don\'t match. Check them and try again.'
                : 'We couldn\'t reach the server. Try again in a moment.');
        }
    }

    if (firstLogin) {
        return <FirstLogin username={firstLogin.username} onBack={() => setFirstLogin(null)} />;
    }

    return (
        <LoginPage title='Log in' heading={SITE_NAME}>
            <form className='form' onSubmit={handleSubmit}>
                <div className='field'>
                    <label htmlFor='username'>Username</label>
                    <input id='username' name='username' autoComplete='username' autoCapitalize='none' autoFocus required />
                </div>
                <div className='field'>
                    <label htmlFor='password'>Password</label>
                    <input id='password' name='password' type='password' autoComplete='current-password' required />
                </div>
                {message && <p className='formError' role='alert'>{message}</p>}
                <button className='button primary' disabled={loggingIn}>
                    {loggingIn ? 'Logging in…' : 'Log in'}
                </button>
                <p>
                    First time here?{' '}
                    <button type='button' className='textButton loginSwitch' onClick={() => setFirstLogin({ username: '' })}>
                        Choose your password
                    </button>
                </p>
                <p className='muted'>Forgot your password? Ask the person who runs this site for a reset link.</p>
            </form>
        </LoginPage>
    );
}
