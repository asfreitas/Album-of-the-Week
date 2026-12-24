const router = require('express').Router();
const asyncHandler = require('./helpers/asyncHandler');
const musicbrainz = require('../services/musicbrainz');

// search for albums
router.get('/', asyncHandler(async (req, res) => {
    const results = await musicbrainz.search(String(req.query.q || ''));

    res.json(results.map(({ id, title, artist, year, cover }) => ({
        album_id: id,
        title,
        artist,
        releaseDate: year && String(year),
        cover
    })));
}));

module.exports = router;
