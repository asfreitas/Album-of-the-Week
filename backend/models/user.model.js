const crypto = require('crypto');
const { promisify } = require('util');
const db = require('../db');

const scrypt = promisify(crypto.scrypt);
const KEY_LENGTH = 64;

// Uses about 64 MB of memory per hash. These can be raised at any time: each hash
// stores the settings it was made with, so existing passwords keep working.
// https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
const COST = { N: 2 ** 16, r: 8, p: 2 };

function deriveKey(password, salt, length, { N, r, p }) {
    // the same accented letter can be encoded in different ways, normalize makes them equal
    return scrypt(password.normalize('NFC'), salt, length, { N, r, p, maxmem: 256 * N * r });
}

// Stored as scrypt$N$r$p$<salt>$<key>
async function hashPassword(password) {
    const salt = crypto.randomBytes(16);
    const key = await deriveKey(password, salt, KEY_LENGTH, COST);

    return ['scrypt', COST.N, COST.r, COST.p, salt.toString('base64'), key.toString('base64')].join('$');
}

async function verifyPassword(password, hash) {
    const [, N, r, p, salt, key] = hash.split('$');
    const expected = Buffer.from(key, 'base64');
    const actual = await deriveKey(password, Buffer.from(salt, 'base64'), expected.length, {
        N: Number(N),
        r: Number(r),
        p: Number(p)
    });

    return crypto.timingSafeEqual(actual, expected);
}

async function getUsernames() {
    const { rows } = await db.query('SELECT id AS "_id", username FROM users ORDER BY created_at, username');
    return rows;
}

// Only the scripts add users, so that nobody can do it through the site.
// Returns false if the user already exists.
async function addWithoutPassword(username) {
    const { rowCount } = await db.query(
        `INSERT INTO users (username)
         SELECT $1::TEXT WHERE NOT EXISTS (SELECT 1 FROM users WHERE lower(username) = lower($1::TEXT))`,
        [username]
    );
    return rowCount === 1;
}

// Capitals don't matter, unless there are more users with almost the same name
async function find(username) {
    const { rows } = await db.query(
        `SELECT id AS "_id", username, password_hash FROM users
         WHERE lower(username) = lower($1::TEXT)
         ORDER BY username = $1::TEXT DESC, username
         LIMIT 1`,
        [username]
    );
    return rows[0] || null;
}

// In case someone else knew the old password
async function endAccess(client, userId) {
    await client.query('DELETE FROM sessions WHERE user_id = $1', [userId]);
    await client.query('DELETE FROM password_resets WHERE user_id = $1', [userId]);
}

// For existing users. Ends their sessions and reset link.
async function changePassword(userId, password) {
    const hash = await hashPassword(password);

    await db.transaction(async client => {
        await client.query('UPDATE users SET password_hash = $2 WHERE id = $1', [userId, hash]);
        await endAccess(client, userId);
    });
}

// Like changePassword, but adds the user if they don't exist yet. Only for the scripts.
async function setPassword(username, password) {
    const hash = await hashPassword(password);

    await db.transaction(async client => {
        const { rows: [user] } = await client.query(
            `INSERT INTO users (username, password_hash) VALUES ($1, $2)
             ON CONFLICT (username) DO UPDATE SET password_hash = excluded.password_hash
             RETURNING id`,
            [username, hash]
        );
        await endAccess(client, user.id);
    });
}

// Sets the password of a user without one. Returns the user, or null if there is no such user.
async function setFirstPassword(username, password) {
    const user = await find(username);

    if (!user || user.password_hash) {
        return null;
    }
    // checks again, because someone else can have set it in the meantime
    const { rowCount } = await db.query(
        'UPDATE users SET password_hash = $2 WHERE id = $1 AND password_hash IS NULL',
        [user._id, await hashPassword(password)]
    );
    return rowCount === 1 ? { _id: user._id, username: user.username } : null;
}

async function needsPassword(username) {
    const user = await find(username);
    return user !== null && !user.password_hash;
}

// Returns the user, or null if the username or password is wrong
async function login(username, password) {
    const user = await find(username);

    if (!user?.password_hash || !await verifyPassword(password, user.password_hash)) {
        return null;
    }
    return { _id: user._id, username: user.username };
}

module.exports = {
    hashPassword,
    verifyPassword,
    getUsernames,
    addWithoutPassword,
    find,
    changePassword,
    setPassword,
    setFirstPassword,
    needsPassword,
    login
};
