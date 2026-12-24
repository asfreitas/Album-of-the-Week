import { Link, NavLink } from 'react-router';
import Disc from './disc';
import { useAuth } from '../hooks/useAuth';

import '../styles/header.css';

export default function Header() {
    const { user, isGuest, logout } = useAuth();

    return (
        <header className='siteHeader'>
            <Link className='brand' to='/'>
                <Disc />
                Album of the Week
            </Link>
            <nav className='siteNav' aria-label='Main'>
                <NavLink to='/' end>Albums</NavLink>
                <NavLink to='/timeline'>Timeline</NavLink>
                {!isGuest && <NavLink to='/search'>Add album</NavLink>}
            </nav>
            <div className='account'>
                <span className='accountName'>{user.username}</span>
                <button type='button' className='textButton' onClick={logout}>Log out</button>
            </div>
        </header>
    );
}
