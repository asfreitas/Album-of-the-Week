import { useState } from 'react';
import Disc from './disc';
import { useAuth } from '../hooks/useAuth';

import '../styles/login.css';

export default function Login() {
    const { login } = useAuth();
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
            console.error(error);
            setMessage(error.status === 401
                ? 'That username and password don\'t match. Check them and try again.'
                : 'We couldn\'t reach the server. Try again in a moment.');
            setLoggingIn(false);
        }
    }

    return (
        <main className='loginPage'>
            <title>Log in - Album of the Week</title>
            <Disc className='loginDisc' />
            <div className='loginContent'>
                <h1>Album of the Week</h1>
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
                </form>
            </div>
        </main>
    );
}
