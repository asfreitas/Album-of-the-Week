import { useCookies } from 'react-cookie';
import Button from 'react-bootstrap/Button';

export default function Logout() {
    const [, setCookie, removeCookie] = useCookies(['user', 'loggedin']);

    function handleClick() {
        removeCookie('user', { path: '/' });
        setCookie('loggedin', false, { path: '/' });
    }

    return <Button onClick={handleClick}>Logout</Button>;
}
