const router = require('express').Router();
const asyncHandler = require('./helpers/asyncHandler');
const User = require('../models/user.model');

function hasCredentials({ username, password }) {
    return [username, password].every(value => typeof value === 'string' && value !== '');
}

router.post('/login', asyncHandler(async (req, res) => {
    const { username, password } = req.body;
    const user = hasCredentials(req.body) ? await User.login(username, password) : null;

    if (!user) {
        return res.status(401).json({ error: 'Invalid username or password' });
    }
    res.json(user);
}));

router.get('/getUsernames', asyncHandler(async (req, res) => {
    res.json(await User.getUsernames());
}));

router.post('/add', asyncHandler(async (req, res) => {
    const { username, password } = req.body;

    if (!hasCredentials(req.body)) {
        return res.status(400).json({ error: 'A username and password are required' });
    }
    await User.addUser(username, password);
    res.json('User added!');
}));

module.exports = router;
