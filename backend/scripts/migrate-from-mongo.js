// Copies all data from MongoDB to the SQL database. MongoDB is only read, never changed.
// Usage: set MONGO_URI and DATABASE_URL in backend/.env, then run "npm run migrate"
require('dotenv').config();

const crypto = require('crypto');
const db = require('../db');
const { hashPassword } = require('../models/user.model');

const COLLECTIONS = ['users', 'artists', 'albums', 'tracks', 'ratings'];

const toInt = value => Number.isFinite(value) ? Math.round(value) : null;
const createdAt = doc => doc._id.getTimestamp();

function getYear(releaseDate) {
    const match = /\d{4}/.exec(releaseDate instanceof Date ? releaseDate.toISOString() : String(releaseDate));
    return match ? Number(match[0]) : null;
}

// Converts the MongoDB documents to table rows, keyed by table name.
// Anything that can't be copied as it is gets described in warnings.
async function convert(docs) {
    const warnings = [];
    const userIds = new Map(); // MongoDB id -> new id
    const artists = new Map();
    const albums = new Map();
    const albumIds = new Map(); // MongoDB id -> Spotify id
    const trackDocs = new Map();
    const tracks = new Map();
    const likes = new Map();
    const ratings = new Map();

    const users = [];
    for (const user of docs.users) {
        const id = crypto.randomUUID();
        userIds.set(String(user._id), id);

        let password = user.password;
        if (typeof password !== 'string' || !password) {
            warnings.push(`User "${user.username}" has no password, so they can't log in until they get a new one`);
            password = crypto.randomBytes(32).toString('base64');
        }
        users.push([id, user.username, await hashPassword(password), createdAt(user)]);
    }

    for (const artist of docs.artists) {
        if (!artist.artist_id) {
            warnings.push(`Skipped artist "${artist.name}": it has no Spotify id`);
            continue;
        }
        // later documents are newer, so they win
        artists.set(artist.artist_id, [artist.artist_id, artist.name, artist.genres || []]);
    }

    // the same track can be stored more than once, so its likes are combined
    for (const track of docs.tracks) {
        const known = trackDocs.get(track.track_id);
        trackDocs.set(track.track_id, {
            ...track,
            likes: [...(known?.likes || []), ...(track.likes || [])]
        });
    }

    let weeklyAlbum;
    for (const album of docs.albums) {
        if (!album.album_id || !album.title) {
            warnings.push(`Skipped album ${album._id}: it has no Spotify id or title`);
            continue;
        }
        albumIds.set(String(album._id), album.album_id);

        if (album.isAlbumOfTheWeek) {
            if (!weeklyAlbum) {
                weeklyAlbum = album.album_id;
            }
            else if (weeklyAlbum !== album.album_id) {
                warnings.push(`"${album.title}" was also marked as album of the week, kept the first one`);
            }
        }
        if (albums.has(album.album_id)) {
            warnings.push(`"${album.title}" was stored more than once, combined into one album`);
            continue;
        }

        const artistId = album.artist_id || 'unknown';
        if (!artists.has(artistId)) {
            warnings.push(`"${album.title}" has no matching artist, saved as "Unknown artist"`);
            artists.set(artistId, [artistId, 'Unknown artist', []]);
        }

        const userId = userIds.get(String(album.user)) || null;
        if (!userId) {
            warnings.push(`"${album.title}" was picked by a user that no longer exists`);
        }

        albums.set(album.album_id, {
            album_id: album.album_id,
            title: album.title,
            artist_id: artistId,
            cover: album.cover || null,
            release_year: getYear(album.releaseDate),
            is_album_of_the_week: false,
            user_id: userId,
            popularity: toInt(album.popularity),
            old_popularity: toInt(album.oldPopularity),
            genres: album.genres || [],
            created_at: createdAt(album)
        });

        [...new Set(album.tracks_array || [])].forEach((trackId, position) => {
            const track = trackDocs.get(trackId);

            if (!track) {
                warnings.push(`"${album.title}": track ${trackId} is missing`);
                return;
            }
            if (tracks.has(trackId)) {
                warnings.push(`"${album.title}": track "${track.name}" already belongs to another album`);
                return;
            }
            tracks.set(trackId, [trackId, album.album_id, position, track.name, toInt(track.length)]);

            for (const like of track.likes) {
                const likedBy = userIds.get(String(like));
                if (likedBy) {
                    likes.set(`${trackId} ${likedBy}`, [trackId, likedBy]);
                }
                else {
                    warnings.push(`Skipped a like of "${track.name}" by a user that no longer exists`);
                }
            }
        });
    }
    if (weeklyAlbum) {
        albums.get(weeklyAlbum).is_album_of_the_week = true;
    }

    const unusedTracks = trackDocs.size - tracks.size;
    if (unusedTracks > 0) {
        warnings.push(`Skipped ${unusedTracks} track(s) that don't belong to any album`);
    }

    for (const rating of docs.ratings) {
        const albumId = albumIds.get(String(rating.album));
        const userId = userIds.get(String(rating.user));
        const value = toInt(rating.rating);

        if (!albumId || !userId || value === null) {
            warnings.push(`Skipped rating ${rating._id}: its album, user or value is missing`);
            continue;
        }
        const key = `${albumId} ${userId}`;
        if (ratings.has(key)) {
            warnings.push(`A user rated "${albums.get(albumId).title}" more than once, kept the newest rating`);
        }
        ratings.set(key, [albumId, userId, value, createdAt(rating)]);
    }

    return {
        warnings,
        tables: {
            users: { columns: ['id', 'username', 'password_hash', 'created_at'], rows: users },
            artists: { columns: ['artist_id', 'name', 'genres'], rows: [...artists.values()] },
            albums: {
                columns: ['album_id', 'title', 'artist_id', 'cover', 'release_year', 'is_album_of_the_week',
                    'user_id', 'popularity', 'old_popularity', 'genres', 'created_at'],
                rows: [...albums.values()].map(album => Object.values(album))
            },
            tracks: {
                columns: ['track_id', 'album_id', 'position', 'name', 'length_ms'],
                rows: [...tracks.values()]
            },
            track_likes: { columns: ['track_id', 'user_id'], rows: [...likes.values()] },
            ratings: { columns: ['album_id', 'user_id', 'rating', 'created_at'], rows: [...ratings.values()] }
        }
    };
}

// Saves everything or nothing. Returns the number of rows per table and the warnings.
async function migrate(docs) {
    const { tables, warnings } = await convert(docs);

    await db.createTables();
    await db.transaction(async client => {
        for (const table of Object.keys(tables)) {
            const { rows } = await client.query(`SELECT 1 FROM ${table} LIMIT 1`);
            if (rows.length > 0) {
                throw new Error(`The ${table} table already has data. Migrate into an empty database.`);
            }
        }
        for (const [table, { columns, rows }] of Object.entries(tables)) {
            await db.insertRows(client, table, columns, rows);
        }
    });

    const counts = Object.fromEntries(Object.entries(tables).map(([table, { rows }]) => [table, rows.length]));
    return { counts, warnings };
}

async function readMongo(uri) {
    const { MongoClient } = require('mongodb');
    const client = new MongoClient(uri);

    try {
        const mongo = client.db();
        const docs = {};
        for (const name of COLLECTIONS) {
            docs[name] = await mongo.collection(name).find().sort({ _id: 1 }).toArray();
        }
        return docs;
    }
    finally {
        await client.close();
    }
}

async function main() {
    if (!process.env.MONGO_URI) {
        throw new Error('MONGO_URI is not set');
    }
    const docs = await readMongo(process.env.MONGO_URI);
    console.log('Found in MongoDB:');
    console.table(Object.fromEntries(COLLECTIONS.map(name => [name, docs[name].length])));

    if (COLLECTIONS.every(name => docs[name].length === 0)) {
        throw new Error('Nothing to copy. Check that MONGO_URI includes the right database name.');
    }

    const { counts, warnings } = await migrate(docs);
    warnings.forEach(warning => console.warn('- ' + warning));
    console.log('Saved to the new database:');
    console.table(counts);
}

if (require.main === module) {
    main()
        .catch(error => {
            console.error('Migration failed, nothing was saved:', error.message);
            process.exitCode = 1;
        })
        .finally(() => db.pool.end());
}

module.exports = { migrate };
