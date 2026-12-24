import { createContext, use, useEffect, useState } from 'react';
import { getData, onUnauthorized, postData } from '../helpers/fetch';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    // undefined until the backend has answered, null when nobody is logged in
    const [user, setUser] = useState();

    useEffect(() => {
        let ignore = false;

        // the session can also end while using the app
        onUnauthorized(() => setUser(null));
        getData('/backend/auth/me')
            .catch(() => null)
            .then(result => {
                if (!ignore) {
                    setUser(result);
                }
            });

        return () => {
            ignore = true;
            onUnauthorized(null);
        };
    }, []);

    async function login(username, password) {
        setUser(await postData('/backend/auth/login', { username, password }));
    }

    // for users who don't have one yet, also logs in
    async function setFirstPassword(username, password) {
        setUser(await postData('/backend/auth/first-password', { username, password }));
    }

    // also logs in
    async function resetPassword(token, password) {
        setUser(await postData('/backend/auth/reset-password', { token, password }));
    }

    async function logout() {
        await postData('/backend/auth/logout');
        setUser(null);
    }

    // guests can look at everything, but not change anything
    const isGuest = user?.username === 'guest';

    return <AuthContext value={{ user, isGuest, login, logout, setFirstPassword, resetPassword }}>{children}</AuthContext>;
}

export function useAuth() {
    return use(AuthContext);
}
