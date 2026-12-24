const { PGlite } = require('@electric-sql/pglite');
const { PGLiteSocketServer } = require('@electric-sql/pglite-socket');
const musicbrainz = require('../services/musicbrainz');

const ids = {
    first: '11111111-1111-4111-8111-111111111111',
    second: '22222222-2222-4222-8222-222222222222',
    empty: '33333333-3333-4333-8333-333333333333',
    unknown: '44444444-4444-4444-8444-444444444444'
};
const track = (id, title) => ({ id, title, length: 1000 });
const credit = (name, joinphrase) => ({ name, joinphrase, artist: { id: 'mb-' + name, name } });

const groups = {
    [ids.first]: {
        id: ids.first,
        title: 'First Album',
        'primary-type': 'Album',
        'first-release-date': '1999-05-01',
        'artist-credit': [credit('Solo')]
    },
    [ids.second]: {
        id: ids.second,
        title: "It's 100% \"quoted\"; DROP TABLE albums",
        'primary-type': 'EP',
        'first-release-date': '2005',
        'artist-credit': [credit('One', ' & '), credit('Two')]
    },
    [ids.empty]: { id: ids.empty, title: 'No tracks', 'artist-credit': [credit('Solo')] }
};
const releases = {
    [ids.first]: [
        { status: 'Bootleg', date: '1990', media: [{ format: 'CD', tracks: [track('bootleg', 'Bootleg')] }] },
        { status: 'Official', date: '1998', media: [{ format: 'CD', tracks: [track('promo', 'Promo')] }] },
        { status: 'Official', media: [{ format: 'CD', tracks: ['X', 'Y', 'Z'].map(id => track(id, id)) }] },
        {
            status: 'Official',
            date: '1999-05-01',
            media: [
                { format: '12" Vinyl', tracks: [track('f1', 'A'), track('f2', 'B')] },
                { format: 'DVD-Video', tracks: [track('video', 'Video')] },
                { format: '12" Vinyl', tracks: [track('f3', 'C')] }
            ]
        }
    ],
    [ids.second]: [{ date: '2005', media: [{ format: null, tracks: [track('s1', 'Only')] }] }]
};

// Stands in for MusicBrainz and the Cover Art Archive, so the tests never contact them
const fake = { requests: [], busy: 0, searchResults: Object.values(groups).slice(0, 2) };
const realFetch = globalThis.fetch;

globalThis.fetch = async (input, options) => {
    const url = new URL(input);

    if (url.hostname === 'coverartarchive.org') {
        return new Response(null, { status: url.pathname.includes(ids.second) ? 404 : 307 });
    }
    if (url.hostname !== 'musicbrainz.org') {
        return realFetch(input, options);
    }
    fake.requests.push({ url, headers: options.headers });

    if (fake.busy > 0) {
        fake.busy--;
        return Response.json({ error: 'busy' }, { status: 503 });
    }
    const type = url.pathname.split('/').pop();
    if (type === 'release') {
        const groupId = url.searchParams.get('release-group');
        if (!groups[groupId]) {
            return Response.json({ error: 'Not Found' }, { status: 404 });
        }
        return Response.json({
            releases: (releases[groupId] || []).map(release => ({ ...release, 'release-group': groups[groupId] }))
        });
    }
    return Response.json({ 'release-groups': fake.searchResults });
};
musicbrainz.config.delay = 0;

// Starts an empty in-memory database and points the app at it. Call before requiring the app.
async function startDatabase() {
    const pglite = await PGlite.create();
    const server = new PGLiteSocketServer({ db: pglite, port: 0, host: '127.0.0.1' });
    const port = await new Promise((resolve, reject) => {
        server.addEventListener('listening', event => resolve(event.detail.port));
        server.start().catch(reject);
    });

    process.env.DATABASE_URL = `postgresql://postgres:postgres@127.0.0.1:${port}/postgres?sslmode=disable`;
    const db = require('../db');
    db.pool.options.max = 1; // PGlite only has a single connection

    return {
        db,
        async stop() {
            await db.pool.end();
            await server.stop();
            await pglite.close();
        }
    };
}

module.exports = { startDatabase, fake, ids, credit };
