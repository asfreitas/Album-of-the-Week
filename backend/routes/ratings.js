const router = require('express').Router();
const asyncHandler = require('./helpers/asyncHandler');
const Rating = require('../models/rating.model');

function checkRating(req, res, next) {
    const { username, rating } = req.body;

    if (!username || username === 'guest') {
        return res.status(403).json({ error: 'You need to log in to rate albums' });
    }
    if (!Number.isInteger(rating) || rating < 0 || rating > 5) {
        return res.status(400).json({ error: 'The rating has to be a whole number from 0 to 5' });
    }
    next();
}

function sendRating(res, rating) {
    if (!rating) {
        return res.status(404).json({ error: 'Rating or user not found' });
    }
    res.json(rating);
}

router.post('/addRating', checkRating, asyncHandler(async (req, res) => {
    const { username, album_id, rating } = req.body;
    sendRating(res, await Rating.addRating(username, album_id, rating));
}));

router.put('/updateRating', checkRating, asyncHandler(async (req, res) => {
    const { _id, rating } = req.body;
    sendRating(res, await Rating.updateRating(rating, _id));
}));

module.exports = router;
