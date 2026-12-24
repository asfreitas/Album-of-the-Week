const router = require('express').Router();
const asyncHandler = require('./helpers/asyncHandler');
const { requireMember } = require('./helpers/session');
const User = require('../models/user.model');

router.get('/getUsernames', asyncHandler(async (req, res) => {
    res.json(await User.getUsernames());
}));

router.post('/add', requireMember, asyncHandler(async (req, res) => {
    const { username, password } = req.body;

    if (typeof username !== 'string' || typeof password !== 'string' || !username || !password) {
        return res.status(400).json({ error: 'A username and password are required' });
    }
    await User.addUser(username, password);
    res.json('User added!');
}));

module.exports = router;
