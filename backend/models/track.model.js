const db = require('../db');

// Liking a track twice has no effect
async function likeTrack(userId, trackId) {
    await db.query(
        'INSERT INTO track_likes (track_id, user_id) VALUES ($1, $2) ON CONFLICT (track_id, user_id) DO NOTHING',
        [trackId, userId]
    );
}

async function unlikeTrack(userId, trackId) {
    await db.query('DELETE FROM track_likes WHERE track_id = $1 AND user_id = $2', [trackId, userId]);
}

module.exports = { likeTrack, unlikeTrack };
