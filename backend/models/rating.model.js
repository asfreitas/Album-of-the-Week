const db = require('../db');

// Adds the user's rating for an album, or replaces their earlier one
async function addRating(userId, albumId, rating) {
    const { rows } = await db.query(
        `INSERT INTO ratings (album_id, user_id, rating) VALUES ($1, $2, $3)
         ON CONFLICT (album_id, user_id) DO UPDATE SET rating = excluded.rating
         RETURNING id AS "_id", rating`,
        [albumId, userId, rating]
    );
    return rows[0];
}

// Returns undefined if the user has no rating with this id
async function updateRating(userId, id, rating) {
    const { rows } = await db.query(
        'UPDATE ratings SET rating = $1 WHERE id = $2 AND user_id = $3 RETURNING id AS "_id", rating',
        [rating, id, userId]
    );
    return rows[0];
}

module.exports = { addRating, updateRating };
