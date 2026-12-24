const router = require('express').Router();
const asyncHandler = require('./helpers/asyncHandler');
const { requireMember } = require('./helpers/session');
const Rating = require('../models/rating.model');

function checkRating(req, res, next) {
    const { rating } = req.body;

    if (!Number.isInteger(rating) || rating < 0 || rating > 5) {
        return res.status(400).json({ error: 'The rating has to be a whole number from 0 to 5' });
    }
    next();
}

router.post('/addRating', requireMember, checkRating, asyncHandler(async (req, res) => {
    const { album_id, rating } = req.body;
    res.json(await Rating.addRating(req.user._id, album_id, rating));
}));

router.put('/updateRating', requireMember, checkRating, asyncHandler(async (req, res) => {
    const { _id, rating } = req.body;
    const updated = await Rating.updateRating(req.user._id, _id, rating);

    if (!updated) {
        return res.status(404).json({ error: 'Rating not found' });
    }
    res.json(updated);
}));

module.exports = router;
