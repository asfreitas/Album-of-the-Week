const router = require('express').Router();
const asyncHandler = require('./helpers/asyncHandler');
const Album = require('../models/album.model');
const Track = require('../models/track.model');
const musicbrainz = require('../services/musicbrainz');

const MUSICBRAINZ_ID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i;

function sendAlbum(res, album) {
    if (!album) {
        return res.status(404).json({ error: 'Album not found' });
    }
    res.json(album);
}

router.get('/getWeeklyAlbum', asyncHandler(async (req, res) => {
    sendAlbum(res, await Album.getWeekly());
}));

router.post('/likeTrack', asyncHandler(async (req, res) => {
    const { user, trackId } = req.body;

    if (!user || user === 'guest') {
        return res.status(403).json({ error: 'You need to log in to like tracks' });
    }
    if (!await Track.likeTrack(user, trackId)) {
        return res.status(404).json({ error: 'User not found' });
    }
    res.json({ liked: true });
}));

router.get('/', asyncHandler(async (req, res) => {
    res.json(await Album.getAll());
}));

router.get('/getYears', asyncHandler(async (req, res) => {
    res.json(await Album.getReleaseYears());
}));

// uses the year of the weekly album when no year is given
router.get('/year', asyncHandler(async (req, res) => {
    const year = Number(req.query.year || (await Album.getWeekly())?.releaseDate);

    res.json(Number.isInteger(year) ? await Album.getByYear(year) : []);
}));

router.post('/add', asyncHandler(async (req, res) => {
    const { album_id, user, isAlbumOfTheWeek, currentuser } = req.body;

    if (!currentuser || currentuser.username === 'guest') {
        return res.status(403).json({ error: 'You need to log in to add albums' });
    }

    if (!MUSICBRAINZ_ID.test(album_id)) {
        return res.status(400).json({ error: 'Invalid album id' });
    }

    const album = await musicbrainz.getAlbum(album_id);

    if (!album) {
        return res.status(404).json({ error: 'MusicBrainz has no album or no tracks for this id' });
    }

    const savedId = await Album.addAlbum({
        album,
        username: user,
        isAlbumOfTheWeek: String(isAlbumOfTheWeek) === 'true'
    });

    if (!savedId) {
        return res.status(404).json({ error: 'User not found' });
    }
    res.status(201).json({ album_id: savedId });
}));

router.get('/:albumId', asyncHandler(async (req, res) => {
    sendAlbum(res, await Album.getById(req.params.albumId));
}));

module.exports = router;
