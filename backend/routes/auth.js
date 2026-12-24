const router = require('express').Router();
const asyncHandler = require('./helpers/asyncHandler');
const session = require('./helpers/session');
const PasswordReset = require('../models/passwordReset.model');
const User = require('../models/user.model');

const MIN_PASSWORD_LENGTH = 8; // the frontend checks this too, in passwordForm.jsx

const isText = value => typeof value === 'string' && value !== '';

function checkNewPassword(req, res, next) {
    if (!isText(req.body.password) || req.body.password.length < MIN_PASSWORD_LENGTH) {
        return res.status(400).json({ error: `The password needs at least ${MIN_PASSWORD_LENGTH} characters` });
    }
    next();
}

router.post('/login', asyncHandler(async (req, res) => {
    const { username, password } = req.body;
    const user = isText(username) && isText(password) ? await User.login(username, password) : null;

    if (!user && isText(username) && await User.needsPassword(username)) {
        return res.status(409).json({ error: 'This user has to choose a password first' });
    }
    if (!user) {
        return res.status(401).json({ error: 'Invalid username or password' });
    }
    await session.start(req, res, user);
    res.json(user);
}));

// For users who were added without a password
router.post('/first-password', checkNewPassword, asyncHandler(async (req, res) => {
    const { username, password } = req.body;
    const user = isText(username) ? await User.setFirstPassword(username, password) : null;

    if (!user) {
        return res.status(404).json({ error: 'There is no user with this name who still needs a password' });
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

// Not 401 for a wrong password, because that means that nobody is logged in
router.post('/change-password', session.requireLogin, session.requireMember, checkNewPassword, asyncHandler(async (req, res) => {
    const { currentPassword, password } = req.body;

    if (!isText(currentPassword) || !await User.login(req.user.username, currentPassword)) {
        return res.status(403).json({ error: 'The current password is wrong' });
    }
    await User.changePassword(req.user._id, password);
    await session.start(req, res, req.user); // the old one ended with the old password
    res.json(req.user);
}));

// Who a reset link is for. This is a POST to keep the token out of the address, and so out of logs.
router.post('/reset-info', asyncHandler(async (req, res) => {
    const { token } = req.body;
    const user = isText(token) ? await PasswordReset.getUser(token) : null;

    if (!user) {
        return res.status(404).json({ error: 'This link does not work anymore' });
    }
    res.json({ username: user.username });
}));

router.post('/reset-password', checkNewPassword, asyncHandler(async (req, res) => {
    const { token, password } = req.body;
    const user = isText(token) ? await PasswordReset.use(token, password) : null;

    if (!user) {
        return res.status(404).json({ error: 'This link does not work anymore' });
    }
    await session.start(req, res, user);
    res.json(user);
}));

module.exports = router;
