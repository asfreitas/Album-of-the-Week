const router = require('express').Router();
const asyncHandler = require('./helpers/asyncHandler');
const hideRatings = require('./helpers/hideRatings');
const { requireMember } = require('./helpers/session');
const Album = require('../models/album.model');
const Track = require('../models/track.model');
const musicbrainz = require('../services/musicbrainz');

const MUSICBRAINZ_ID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i;

function sendAlbum(req, res, album) {
    if (!album) {
        return res.status(404).json({ error: 'Album not found' });
    }
    res.json(hideRatings(album, req.user));
}

router.get('/getWeeklyAlbum', asyncHandler(async (req, res) => {
    sendAlbum(req, res, await Album.getWeekly());
}));

router.post('/reveal', asyncHandler(async (req, res) => {
    await Album.reveal(req.user._id, req.body.album_id);
    sendAlbum(req, res, await Album.getById(req.body.album_id));
}));

router.post('/likeTrack', requireMember, asyncHandler(async (req, res) => {
    await Track.likeTrack(req.user._id, req.body.trackId);
    res.json({ liked: true });
}));

router.post('/unlikeTrack', requireMember, asyncHandler(async (req, res) => {
    await Track.unlikeTrack(req.user._id, req.body.trackId);
    res.json({ liked: false });
}));

router.get('/', asyncHandler(async (req, res) => {
    res.json((await Album.getAll()).map(album => hideRatings(album, req.user)));
}));

router.get('/getYears', asyncHandler(async (req, res) => {
    res.json(await Album.getReleaseYears());
}));

// uses the year of the weekly album when no year is given
router.get('/year', asyncHandler(async (req, res) => {
    const year = Number(req.query.year || (await Album.getWeekly())?.releaseDate);
    const albums = Number.isInteger(year) ? await Album.getByYear(year) : [];

    res.json(albums.map(album => hideRatings(album, req.user)));
}));

router.post('/add', requireMember, asyncHandler(async (req, res) => {
    // user is who picked the album, which can be someone else
    const { album_id, user, isAlbumOfTheWeek } = req.body;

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
    sendAlbum(req, res, await Album.getById(req.params.albumId));
}));

module.exports = router;
