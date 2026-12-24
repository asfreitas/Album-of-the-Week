// before the components, so their styles can override these
import '@fontsource-variable/bricolage-grotesque/opsz.css';
import './styles/base.css';

import { Navigate, Route, Routes, useLocation } from 'react-router';
import Account from './components/account';
import Header from './components/header';
import Home from './components/home';
import Search from './components/search';
import AddItem from './components/addItem';
import ItemPage from './components/itemPage';
import Login from './components/login';
import MovieCredits from './components/movieCredits';
import ResetPassword from './components/resetPassword';
import Timeline from './components/timeline';
import { albums, movies } from './helpers/kinds';
import { useAuth } from './hooks/useAuth';
import { useScrollToTop } from './hooks/useScroll';

export default function App() {
    const { user } = useAuth();
    const { pathname, hash } = useLocation();
    useScrollToTop();

    // still finding out whether someone is logged in
    if (user === undefined) {
        return null;
    }

    // for people who can't log in
    if (pathname === '/reset-password') {
        return <ResetPassword key={hash} token={hash.slice(1)} />;
    }

    // on every address, so people end up on the page they came for
    if (!user) {
        return <Login />;
    }

    const kind = /^\/movies(\/|$)/.test(pathname) ? movies : albums;

    return (
        <>
            <Header kind={kind} />
            {/* the key keeps things like the filter from moving along to the other kind */}
            <main key={kind.name}>
                <Routes>
                    <Route path='/' element={<Home kind={albums} />} />
                    <Route path='/addalbum' element={<AddItem kind={albums} />} />
                    <Route path='/albums/weekly' element={<ItemPage kind={albums} isWeekly />} />
                    <Route path='/albums/:id' element={<ItemPage kind={albums} />} />
                    <Route path='/search' element={<Search kind={albums} />} />
                    <Route path='/timeline' element={<Timeline kind={albums} />} />
                    {/* the timeline replaced the page with years */}
                    <Route path='/year' element={<Navigate to='/timeline' replace />} />

                    <Route path='/movies' element={<Home kind={movies} />} />
                    <Route path='/movies/add' element={<AddItem kind={movies} />} />
                    <Route path='/movies/weekly' element={<ItemPage kind={movies} isWeekly />} />
                    <Route path='/movies/search' element={<Search kind={movies} />} />
                    <Route path='/movies/timeline' element={<Timeline kind={movies} />} />
                    <Route path='/movies/:id' element={<ItemPage kind={movies} />} />

                    <Route path='/account' element={<Account />} />
                    <Route path='*' element={<Navigate to='/' replace />} />
                </Routes>
            </main>
            {kind === movies && <MovieCredits />}
        </>
    );
}
