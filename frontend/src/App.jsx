import { Route, Routes } from 'react-router';
import Header from './header/header';
import AlbumList from './components/albumlist';
import Search from './components/search';
import AddAlbum from './components/addAlbum';
import AlbumViewer from './components/albumViewer';
import Login from './components/login/login';
import WeeklyAlbum from './components/albumOfTheWeek';
import CurrentYear from './components/currentYear';

import 'bootstrap/dist/css/bootstrap.min.css';
import './app.css';

export default function App() {
    return (
        <div className='root'>
            <Header />
            <main className='pb-3 pt-5'>
                <Routes>
                    <Route path='/' element={<AlbumList />} />
                    <Route path='/addalbum' element={<AddAlbum />} />
                    <Route path='/albums/weekly' element={<WeeklyAlbum />} />
                    <Route path='/albums/:albumId' element={<AlbumViewer />} />
                    <Route path='/search' element={<Search />} />
                    <Route path='/login' element={<Login />} />
                    <Route path='/year' element={<CurrentYear />} />
                </Routes>
            </main>
        </div>
    );
}
