const router = require('express').Router();
const asyncHandler = require('./helpers/asyncHandler');
const checkRating = require('./helpers/checkRating');
const hideRatings = require('./helpers/hideRatings');
const { requireMember } = require('./helpers/session');
const Movie = require('../models/movie.model');
const tmdb = require('../services/tmdb');

const TMDB_ID = /^\d{1,10}$/;

function sendMovie(req, res, movie) {
    if (!movie) {
        return res.status(404).json({ error: 'Movie not found' });
    }
    res.json(hideRatings(movie, req.user));
}

router.get('/', asyncHandler(async (req, res) => {
    res.json((await Movie.getAll()).map(movie => hideRatings(movie, req.user)));
}));

router.get('/weekly', asyncHandler(async (req, res) => {
    sendMovie(req, res, await Movie.getWeekly());
}));

router.post('/reveal', asyncHandler(async (req, res) => {
    await Movie.reveal(req.user._id, req.body.movie_id);
    sendMovie(req, res, await Movie.getById(req.body.movie_id));
}));

router.get('/search', asyncHandler(async (req, res) => {
    const results = await tmdb.search(String(req.query.q || ''));

    res.json(results.map(({ id, title, year, poster }) => ({
        movie_id: id,
        title,
        releaseDate: year && String(year),
        cover: poster
    })));
}));

router.post('/add', requireMember, asyncHandler(async (req, res) => {
    // user is who picked the movie, which can be someone else
    const { movie_id, user, isMovieOfTheWeek } = req.body;

    if (!TMDB_ID.test(movie_id)) {
        return res.status(400).json({ error: 'Invalid movie id' });
    }

    const movie = await tmdb.getMovie(movie_id);

    if (!movie) {
        return res.status(404).json({ error: 'TMDB has no movie with this id' });
    }

    const savedId = await Movie.addMovie({ movie, username: user, isMovieOfTheWeek: isMovieOfTheWeek === true });

    if (!savedId) {
        return res.status(404).json({ error: 'User not found' });
    }
    res.status(201).json({ movie_id: savedId });
}));

router.post('/rate', requireMember, checkRating, asyncHandler(async (req, res) => {
    const { movie_id, rating } = req.body;
    res.json(await Movie.addRating(req.user._id, movie_id, rating));
}));

router.get('/:movieId', asyncHandler(async (req, res) => {
    sendMovie(req, res, await Movie.getById(req.params.movieId));
}));

module.exports = router;
