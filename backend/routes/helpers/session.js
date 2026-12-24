const asyncHandler = require('./asyncHandler');
const Session = require('../../models/session.model');

const COOKIE = 'session';

// JavaScript in the browser can't read the cookie, and other sites can't make requests with it
const getOptions = req => ({ httpOnly: true, sameSite: 'lax', secure: req.secure, path: '/' });

function getToken(req) {
    const cookies = (req.headers.cookie || '').split(';').map(cookie => cookie.trim());
    return cookies.find(cookie => cookie.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);
}

async function getUser(req) {
    const token = getToken(req);
    return token ? Session.getUser(token) : null;
}

async function start(req, res, user) {
    const { token, expires } = await Session.create(user._id);
    res.cookie(COOKIE, token, { ...getOptions(req), expires });
}

async function end(req, res) {
    const token = getToken(req);

    if (token) {
        await Session.remove(token);
    }
    res.clearCookie(COOKIE, getOptions(req));
}

// Sets req.user for the routes that come after it
const requireLogin = asyncHandler(async (req, res, next) => {
    req.user = await getUser(req);

    if (!req.user) {
        return res.status(401).json({ error: 'You need to log in' });
    }
    next();
});

// The guest account can look at everything, but not change anything
function requireMember(req, res, next) {
    if (req.user.username === 'guest') {
        return res.status(403).json({ error: 'Guests cannot do this' });
    }
    next();
}

module.exports = { getUser, start, end, requireLogin, requireMember };
