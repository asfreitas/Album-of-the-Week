import { useCookies } from 'react-cookie';

// Returns the logged in user, or null
export function useCurrentUser() {
    const [cookies] = useCookies(['user', 'loggedin']);
    const loggedIn = String(cookies.loggedin) === 'true';

    return loggedIn && cookies.user ? cookies.user : null;
}
