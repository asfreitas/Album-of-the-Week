const crypto = require('crypto');

function createToken() {
    return crypto.randomBytes(32).toString('base64url');
}

// Only hashes are stored, so nobody can log in with what's in the database.
// The tokens are long and random, so unlike passwords they don't need a slow hash.
function hashToken(token) {
    return crypto.createHash('sha256').update(token).digest('hex');
}

module.exports = { createToken, hashToken };
