import Disc from './disc';
import { movies } from '../helpers/kinds';

import '../styles/login.css';

export const SITE_NAME = 'Album & Movie of the Week';

// The look of the pages for people who aren't logged in
export default function LoginPage({ title, heading, className = '', children }) {
    return (
        <main className='loginPage'>
            <title>{`${title} - ${SITE_NAME}`}</title>
            <Disc className='loginDisc' />
            <Disc className='loginDisc' kind={movies} />
            <div className={`loginContent ${className}`}>
                <h1>{heading}</h1>
                {children}
            </div>
        </main>
    );
}
