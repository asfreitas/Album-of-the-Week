const router = require('express').Router();
const asyncHandler = require('./helpers/asyncHandler');
const session = require('./helpers/session');
const User = require('../models/user.model');

const isText = value => typeof value === 'string' && value !== '';

router.post('/login', asyncHandler(async (req, res) => {
    const { username, password } = req.body;
    const user = isText(username) && isText(password) ? await User.login(username, password) : null;

    if (!user) {
        return res.status(401).json({ error: 'Invalid username or password' });
    }
    await session.start(req, res, user);
    res.json(user);
}));

router.post('/logout', asyncHandler(async (req, res) => {
    await session.end(req, res);
    res.json({ loggedOut: true });
}));

// The logged in user, or null
router.get('/me', asyncHandler(async (req, res) => {
    res.json(await session.getUser(req));
}));

module.exports = router;
