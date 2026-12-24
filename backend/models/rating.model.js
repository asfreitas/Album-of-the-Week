const db = require('../db');

// Adds the user's rating for an album, or replaces their earlier one.
// Returns undefined if the user doesn't exist.
async function addRating(username, albumId, rating) {
    const { rows } = await db.query(
        `INSERT INTO ratings (album_id, user_id, rating)
         SELECT $1::TEXT, id, $3::INT4 FROM users WHERE username = $2
         ON CONFLICT (album_id, user_id) DO UPDATE SET rating = excluded.rating
         RETURNING id AS "_id", rating`,
        [albumId, username, rating]
    );
    return rows[0];
}

async function updateRating(rating, id) {
    const { rows } = await db.query(
        'UPDATE ratings SET rating = $1 WHERE id = $2 RETURNING id AS "_id", rating',
        [rating, id]
    );
    return rows[0];
}

module.exports = { addRating, updateRating };
