const db = require('../db');
const User = require('./user.model');
const { createToken, hashToken } = require('./helpers/token');

const DURATION = 24 * 60 * 60 * 1000; // 24 hours

// Returns the token for a reset link, or null if the user doesn't exist.
// Earlier links of the user stop working.
async function create(username) {
    const token = createToken();
    const { rows: [reset] } = await db.query(
        `INSERT INTO password_resets (user_id, token_hash, expires_at)
         SELECT id, $2::TEXT, $3::TIMESTAMPTZ FROM users WHERE username = $1
         ON CONFLICT (user_id) DO UPDATE SET token_hash = excluded.token_hash, expires_at = excluded.expires_at
         RETURNING expires_at`,
        [username, hashToken(token), new Date(Date.now() + DURATION)]
    );
    return reset ? { token, expires: reset.expires_at } : null;
}

// The user that a link is for, or null if the link is unknown, used or expired
async function getUser(token) {
    const { rows } = await db.query(
        `SELECT users.id AS "_id", users.username
         FROM password_resets
         JOIN users ON users.id = password_resets.user_id
         WHERE password_resets.token_hash = $1 AND password_resets.expires_at > now()`,
        [hashToken(token)]
    );
    return rows[0] || null;
}

// Sets the password and returns the user, or null if the link doesn't work
async function use(token, password) {
    const user = await getUser(token);

    if (!user) {
        return null;
    }
    const hash = await User.hashPassword(password);

    return db.transaction(async client => {
        // deleting it first makes sure that a link only works once, also for requests at the same time
        const { rowCount } = await client.query(
            'DELETE FROM password_resets WHERE token_hash = $1 AND expires_at > now()',
            [hashToken(token)]
        );
        if (rowCount === 0) {
            return null;
        }
        await client.query('UPDATE users SET password_hash = $2 WHERE id = $1', [user._id, hash]);
        await client.query('DELETE FROM sessions WHERE user_id = $1', [user._id]);
        return user;
    });
}

module.exports = { create, getUser, use };
