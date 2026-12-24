import { faUser } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Link, NavLink } from 'react-router';
import Disc from './disc';
import { albums, movies } from '../helpers/kinds';
import { useAuth } from '../hooks/useAuth';

import '../styles/header.css';

export default function Header({ kind }) {
    const { user, isGuest, logout } = useAuth();

    return (
        <header className='siteHeader'>
            <Link className='brand' to={kind.paths.home}>
                <Disc kind={kind} />
                {kind.title}
            </Link>
            <nav className='siteNav' aria-label='Main'>
                <div className='kindSwitch'>
                    <Link to={albums.paths.home} aria-current={kind === albums || undefined}>Albums</Link>
                    <Link to={movies.paths.home} aria-current={kind === movies || undefined}>Movies</Link>
                </div>
                <NavLink to={kind.paths.timeline}>Timeline</NavLink>
                {!isGuest && <NavLink to={kind.paths.search}>Add {kind.name}</NavLink>}
            </nav>
            <div className='account'>
                {isGuest ? <span className='accountName'>{user.username}</span> : (
                    <NavLink className='accountLink' to='/account' title='Your account'>
                        <FontAwesomeIcon icon={faUser} />
                        <span className='accountName'>{user.username}</span>
                    </NavLink>
                )}
                <button type='button' className='textButton' onClick={logout}>Log out</button>
            </div>
        </header>
    );
}
