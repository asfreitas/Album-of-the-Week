import noCover from '../assets/no-cover.svg';
import noPoster from '../assets/no-poster.svg';

// Albums and movies share their pages. This is everything that differs between them.
export const albums = {
    name: 'album',
    plural: 'albums',
    oneOf: 'an album',
    title: 'Album of the Week',
    paths: {
        home: '/',
        timeline: '/timeline',
        search: '/search',
        add: '/addalbum',
        item: id => `/albums/${id}`
    },
    api: {
        all: '/backend/album',
        weekly: '/backend/album/getWeeklyAlbum',
        item: id => `/backend/album/${encodeURIComponent(id)}`,
        search: query => `/backend/addNew?q=${encodeURIComponent(query)}`,
        add: '/backend/album/add',
        rate: '/backend/ratings/addRating',
        reveal: '/backend/album/reveal'
    },
    idField: 'album_id',
    weeklyField: 'isAlbumOfTheWeek',
    getCreator: album => album.artist?.name,
    creatorPrefix: '',
    noImage: noCover,
    weeklyLabel: 'This week we’re listening to',
    openLabel: 'Tracks and ratings',
    filterPlaceholder: 'Title, artist, year or friend',
    searchPlaceholder: 'Album or artist',
    searchTip: 'Check the spelling, or try only the album title.',
    source: 'MusicBrainz'
};

export const movies = {
    name: 'movie',
    plural: 'movies',
    oneOf: 'a movie',
    title: 'Movie of the Week',
    paths: {
        home: '/movies',
        timeline: '/movies/timeline',
        search: '/movies/search',
        add: '/movies/add',
        item: id => `/movies/${id}`
    },
    api: {
        all: '/backend/movie',
        weekly: '/backend/movie/weekly',
        item: id => `/backend/movie/${encodeURIComponent(id)}`,
        search: query => `/backend/movie/search?q=${encodeURIComponent(query)}`,
        add: '/backend/movie/add',
        rate: '/backend/movie/rate',
        reveal: '/backend/movie/reveal'
    },
    idField: 'movie_id',
    weeklyField: 'isMovieOfTheWeek',
    getCreator: movie => movie.director,
    creatorPrefix: 'Directed by ',
    noImage: noPoster,
    weeklyLabel: 'This week we’re watching',
    openLabel: 'Details and ratings',
    filterPlaceholder: 'Title, director, year or friend',
    searchPlaceholder: 'Movie title',
    searchTip: 'Check the spelling, or try part of the title.',
    source: 'TMDB'
};
