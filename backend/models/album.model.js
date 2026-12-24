const db = require('../db');

const SELECT_ALBUMS = `
    SELECT
        albums.album_id,
        albums.title,
        albums.cover,
        albums.release_year::TEXT AS "releaseDate",
        albums.is_album_of_the_week AS "isAlbumOfTheWeek",
        albums.popularity,
        albums.old_popularity AS "oldPopularity",
        albums.genres,
        (SELECT AVG(rating)::FLOAT8 FROM ratings WHERE ratings.album_id = albums.album_id) AS "averageRating",
        (SELECT COUNT(*)::INT4 FROM ratings WHERE ratings.album_id = albums.album_id) AS "ratingCount",
        json_build_object(
            'artist_id', artists.artist_id,
            'name', artists.name,
            'genres', artists.genres
        ) AS artist,
        CASE WHEN users.id IS NOT NULL
            THEN json_build_object('_id', users.id, 'username', users.username)
        END AS "user"
    FROM albums
    JOIN artists ON artists.artist_id = albums.artist_id
    LEFT JOIN users ON users.id = albums.user_id`;

const ORDER = 'ORDER BY albums.created_at, albums.album_id';

async function getTracks(albumId) {
    const { rows } = await db.query(
        `SELECT
            tracks.track_id,
            tracks.name,
            tracks.length_ms AS length,
            COALESCE(
                json_agg(json_build_object('_id', users.id, 'username', users.username)
                    ORDER BY track_likes.created_at, users.username)
                    FILTER (WHERE users.id IS NOT NULL),
                '[]'::JSON
            ) AS likes
         FROM tracks
         LEFT JOIN track_likes ON track_likes.track_id = tracks.track_id
         LEFT JOIN users ON users.id = track_likes.user_id
         WHERE tracks.album_id = $1
         GROUP BY tracks.track_id, tracks.name, tracks.length_ms, tracks.position
         ORDER BY tracks.position`,
        [albumId]
    );
    return rows;
}

async function getRatings(albumId) {
    const { rows } = await db.query(
        `SELECT
            ratings.id AS "_id",
            ratings.rating,
            json_build_object('_id', users.id, 'username', users.username) AS "user"
         FROM ratings
         JOIN users ON users.id = ratings.user_id
         WHERE ratings.album_id = $1
         ORDER BY ratings.created_at, users.username`,
        [albumId]
    );
    return rows;
}

// Adds the tracks and ratings that are only needed when showing a single album
async function withDetails(album) {
    if (!album) {
        return null;
    }
    const [tracks, ratings] = await Promise.all([getTracks(album.album_id), getRatings(album.album_id)]);

    return { ...album, tracks, ratings };
}

async function getAll() {
    const { rows } = await db.query(`${SELECT_ALBUMS} ${ORDER}`);
    return rows;
}

async function getByYear(year) {
    const { rows } = await db.query(`${SELECT_ALBUMS} WHERE albums.release_year = $1 ${ORDER}`, [year]);
    return rows;
}

async function getById(albumId) {
    const { rows } = await db.query(`${SELECT_ALBUMS} WHERE albums.album_id = $1`, [albumId]);
    return withDetails(rows[0]);
}

async function getWeekly() {
    const { rows } = await db.query(`${SELECT_ALBUMS} WHERE albums.is_album_of_the_week`);
    return withDetails(rows[0]);
}

async function getReleaseYears() {
    const { rows } = await db.query(
        `SELECT DISTINCT release_year FROM albums WHERE release_year IS NOT NULL ORDER BY release_year`
    );
    return rows.map(row => String(row.release_year));
}

// Saves an album from services/musicbrainz with its artist and tracks.
// Adding an album again only updates who picked it, its cover and whether it's the album of the week.
// Returns the id of the saved album, or null if the user doesn't exist.
async function addAlbum({ album, username, isAlbumOfTheWeek }) {
    return db.transaction(async client => {
        const { rows: [user] } = await client.query('SELECT id FROM users WHERE username = $1', [username]);

        if (!user) {
            return null;
        }

        if (isAlbumOfTheWeek) {
            await client.query('UPDATE albums SET is_album_of_the_week = false WHERE is_album_of_the_week');
        }

        const { rows: [existing] } = await client.query(
            `UPDATE albums SET is_album_of_the_week = $2, user_id = $3, cover = COALESCE($4, cover)
             WHERE musicbrainz_id = $1
             RETURNING album_id`,
            [album.id, isAlbumOfTheWeek, user.id, album.cover]
        );

        if (existing) {
            return existing.album_id;
        }

        await client.query(
            `INSERT INTO artists (artist_id, name) VALUES ($1, $2)
             ON CONFLICT (artist_id) DO UPDATE SET name = excluded.name`,
            [album.artist.id, album.artist.name]
        );
        await client.query(
            `INSERT INTO albums (album_id, musicbrainz_id, title, artist_id, cover, release_year,
                is_album_of_the_week, user_id)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
            [
                album.id,
                album.id,
                album.title,
                album.artist.id,
                album.cover,
                album.year,
                isAlbumOfTheWeek,
                user.id
            ]
        );
        await db.insertRows(
            client,
            'tracks',
            ['track_id', 'album_id', 'position', 'name', 'length_ms'],
            album.tracks.map((track, index) => [track.id, album.id, index, track.name, track.length])
        );
        return album.id;
    });
}

module.exports = { getAll, getByYear, getById, getWeekly, getReleaseYears, addAlbum };
