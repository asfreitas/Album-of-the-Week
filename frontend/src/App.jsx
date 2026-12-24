// before the components, so their styles can override these
import '@fontsource-variable/bricolage-grotesque/opsz.css';
import './styles/base.css';

import { Navigate, Route, Routes } from 'react-router';
import Header from './components/header';
import Home from './components/home';
import Search from './components/search';
import AddAlbum from './components/addAlbum';
import AlbumPage from './components/albumPage';
import Login from './components/login';
import Timeline from './components/timeline';
import { useAuth } from './hooks/useAuth';
import { useScrollToTop } from './hooks/useScroll';

export default function App() {
    const { user } = useAuth();
    useScrollToTop();

    // still finding out whether someone is logged in
    if (user === undefined) {
        return null;
    }

    // on every address, so people end up on the page they came for
    if (!user) {
        return <Login />;
    }

    return (
        <>
            <Header />
            <main>
                <Routes>
                    <Route path='/' element={<Home />} />
                    <Route path='/addalbum' element={<AddAlbum />} />
                    <Route path='/albums/weekly' element={<AlbumPage isWeeklyAlbum />} />
                    <Route path='/albums/:albumId' element={<AlbumPage />} />
                    <Route path='/search' element={<Search />} />
                    <Route path='/timeline' element={<Timeline />} />
                    {/* the timeline replaced the page with years */}
                    <Route path='/year' element={<Navigate to='/timeline' replace />} />
                    <Route path='*' element={<Navigate to='/' replace />} />
                </Routes>
            </main>
        </>
    );
}
