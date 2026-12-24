const db = require('../db');

// Returns false if the user doesn't exist. Liking a track twice has no effect.
async function likeTrack(username, trackId) {
    const { rows: [user] } = await db.query('SELECT id FROM users WHERE username = $1', [username]);

    if (!user) {
        return false;
    }
    await db.query(
        'INSERT INTO track_likes (track_id, user_id) VALUES ($1, $2) ON CONFLICT (track_id, user_id) DO NOTHING',
        [trackId, user.id]
    );
    return true;
}

module.exports = { likeTrack };
