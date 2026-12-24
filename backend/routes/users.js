const router = require('express').Router();
const asyncHandler = require('./helpers/asyncHandler');
const User = require('../models/user.model');

router.get('/getUsernames', asyncHandler(async (req, res) => {
    res.json(await User.getUsernames());
}));

module.exports = router;
