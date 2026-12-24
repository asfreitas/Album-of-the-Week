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

async function addUser(username, password) {
    await db.query('INSERT INTO users (username, password_hash) VALUES ($1, $2)', [
        username,
        await hashPassword(password)
    ]);
}

// Adds the user if they don't exist yet. Ends their sessions, in case someone else knew the old password.
async function setPassword(username, password) {
    const hash = await hashPassword(password);

    await db.transaction(async client => {
        const { rows: [user] } = await client.query(
            `INSERT INTO users (username, password_hash) VALUES ($1, $2)
             ON CONFLICT (username) DO UPDATE SET password_hash = excluded.password_hash
             RETURNING id`,
            [username, hash]
        );
        await client.query('DELETE FROM sessions WHERE user_id = $1', [user.id]);
    });
}

// Returns the user, or null if the username or password is wrong
async function login(username, password) {
    const { rows: [user] } = await db.query(
        'SELECT id AS "_id", username, password_hash FROM users WHERE username = $1',
        [username]
    );

    if (!user || !await verifyPassword(password, user.password_hash)) {
        return null;
    }
    return { _id: user._id, username: user.username };
}

module.exports = { hashPassword, verifyPassword, getUsernames, addUser, setPassword, login };
