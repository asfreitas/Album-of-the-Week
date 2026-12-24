const crypto = require('crypto');
const db = require('../db');

const DURATION = 30 * 24 * 60 * 60 * 1000; // 30 days

// Only hashes are stored, so nobody can log in with what's in the database.
// The tokens are long and random, so unlike passwords they don't need a slow hash.
function hashToken(token) {
    return crypto.createHash('sha256').update(token).digest('hex');
}

// Returns the token that the browser has to send with each request
async function create(userId) {
    const token = crypto.randomBytes(32).toString('base64url');
    const expires = new Date(Date.now() + DURATION);

    await db.query('DELETE FROM sessions WHERE expires_at <= now()');
    await db.query('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)', [
        hashToken(token),
        userId,
        expires
    ]);
    return { token, expires };
}

// Returns null if the token is unknown or has expired
async function getUser(token) {
    const { rows } = await db.query(
        `SELECT users.id AS "_id", users.username
         FROM sessions
         JOIN users ON users.id = sessions.user_id
         WHERE sessions.token_hash = $1 AND sessions.expires_at > now()`,
        [hashToken(token)]
    );
    return rows[0] || null;
}

async function remove(token) {
    await db.query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(token)]);
}

module.exports = { create, getUser, remove };
