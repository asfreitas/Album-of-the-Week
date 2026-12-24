module.exports = function checkRating(req, res, next) {
    const { rating } = req.body;

    if (!Number.isInteger(rating) || rating < 0 || rating > 5) {
        return res.status(400).json({ error: 'The rating has to be a whole number from 0 to 5' });
    }
    next();
};
