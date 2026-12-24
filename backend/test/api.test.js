const { after, before, test } = require('node:test');
const assert = require('node:assert/strict');
const { startDatabase, fake, ids } = require('./helpers');

let database;
let server;

async function request(method, path, body) {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/backend${path}`, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: body && JSON.stringify(body)
    });
    return { status: response.status, body: await response.json() };
}
const get = path => request('GET', path);
const post = (path, body) => request('POST', path, body);

const newAlbum = (id, extra) => ({
    album_id: id,
    user: 'alice',
    isAlbumOfTheWeek: false,
    currentuser: { username: 'alice' },
    ...extra
});

before(async () => {
    database = await startDatabase();
    await database.db.createTables();
    const app = require('../app');
    await new Promise(resolve => { server = app.listen(0, '127.0.0.1', resolve); });
});

after(async () => {
    await new Promise(resolve => server.close(resolve));
    await database.stop();
});

test('the tables can be created again without losing anything', async () => {
    await database.db.createTables();
});

test('an empty database', async () => {
    assert.deepEqual((await get('/album')).body, []);
    assert.deepEqual((await get('/album/getYears')).body, []);
    assert.deepEqual((await get('/album/year')).body, []);
    assert.equal((await get('/album/getWeeklyAlbum')).status, 404);
    assert.equal((await get('/album/nope')).status, 404);
});

test('users can be added and log in', async () => {
    assert.equal((await post('/users/add', { username: 'alice', password: 'secret' })).status, 200);
    assert.equal((await post('/users/add', { username: 'bob', password: 'hunter2' })).status, 200);
    assert.equal((await post('/users/add', { username: 'alice', password: 'other' })).status, 409);
    assert.equal((await post('/users/add', { username: 'carol' })).status, 400);

    const { status, body } = await post('/users/login', { username: 'alice', password: 'secret' });
    assert.equal(status, 200);
    assert.deepEqual(Object.keys(body), ['_id', 'username']);

    assert.equal((await post('/users/login', { username: 'alice', password: 'wrong' })).status, 401);
    assert.equal((await post('/users/login', { username: 'nobody', password: 'secret' })).status, 401);
    assert.equal((await post('/users/login', {})).status, 401);
    assert.equal((await post('/users/login', { username: 'alice', password: { a: 1 } })).status, 401);

    const names = (await get('/users/getUsernames')).body;
    assert.deepEqual(names.map(user => user.username), ['alice', 'bob']);
    assert.deepEqual(Object.keys(names[0]), ['_id', 'username']);
});

test('passwords can contain any characters', async () => {
    const user = { username: 'erin', password: '\u5bc6\u7801 \u{1F3B5} ' };

    assert.equal((await post('/users/add', user)).status, 200);
    assert.equal((await post('/users/login', user)).status, 200);
});

test('passwords are stored hashed, with a different salt each', async () => {
    await post('/users/add', { username: 'dave', password: 'secret' });
    const { rows } = await database.db.query(
        `SELECT password_hash FROM users WHERE username IN ('alice', 'dave')`
    );
    assert.ok(rows.every(row => row.password_hash.startsWith('scrypt$') && !row.password_hash.includes('secret')));
    assert.notEqual(rows[0].password_hash, rows[1].password_hash);
});

test('passwords are checked with the settings stored in their hash', async () => {
    const { hashPassword, verifyPassword } = require('../models/user.model');
    const crypto = require('node:crypto');

    // made with weaker settings than the current ones
    const salt = crypto.randomBytes(16);
    const key = crypto.scryptSync('secret', salt, 32, { N: 1024, r: 8, p: 1 });
    const oldHash = `scrypt$1024$8$1$${salt.toString('base64')}$${key.toString('base64')}`;
    assert.equal(await verifyPassword('secret', oldHash), true);
    assert.equal(await verifyPassword('Secret', oldHash), false);

    assert.match(await hashPassword('secret'), /^scrypt\$65536\$8\$2\$/);
    assert.equal(await verifyPassword('caf\u00e9', await hashPassword('cafe\u0301')), true);
});

test('albums can be added', async () => {
    assert.equal((await post('/album/add', newAlbum(ids.first, { isAlbumOfTheWeek: true }))).status, 201);

    const { body } = await get(`/album/${ids.first}`);
    assert.equal(body.title, 'First Album');
    assert.equal(body.releaseDate, '1999');
    assert.equal(body.isAlbumOfTheWeek, true);
    assert.equal(body.cover, `https://coverartarchive.org/release-group/${ids.first}/front-500`);
    assert.deepEqual(body.artist, { artist_id: 'mb-Solo', name: 'Solo', genres: [] });
    assert.equal(body.user.username, 'alice');
    assert.deepEqual(body.tracks.map(track => track.name), ['A', 'B', 'C']);
    assert.deepEqual(body.tracks[0], { track_id: 'f1', name: 'A', length: 1000, likes: [] });
    assert.deepEqual(body.ratings, []);
});

test('only one album is the album of the week', async () => {
    assert.equal((await get('/album/getWeeklyAlbum')).body.album_id, ids.first);
    assert.equal((await post('/album/add', newAlbum(ids.second, { user: 'bob', isAlbumOfTheWeek: 'true' }))).status, 201);
    assert.equal((await get('/album/getWeeklyAlbum')).body.album_id, ids.second);

    const albums = (await get('/album')).body;
    assert.deepEqual(albums.map(album => album.isAlbumOfTheWeek), [false, true]);
    assert.equal(albums[1].title, "It's 100% \"quoted\"; DROP TABLE albums");
    assert.equal(albums[1].cover, null);
    assert.equal(albums[1].artist.name, 'One & Two');
});

test('albums are listed by year', async () => {
    assert.deepEqual((await get('/album/getYears')).body, ['1999', '2005']);
    assert.deepEqual((await get('/album/year?year=1999')).body.map(album => album.album_id), [ids.first]);
    assert.deepEqual((await get('/album/year')).body.map(album => album.album_id), [ids.second]);
    assert.deepEqual((await get('/album/year?year=abc')).body, []);
});

test('tracks can be liked once per user', async () => {
    for (const user of ['bob', 'alice', 'bob']) {
        assert.equal((await post('/album/likeTrack', { user, trackId: 'f2' })).status, 200);
    }
    const { tracks } = (await get(`/album/${ids.first}`)).body;
    assert.deepEqual(tracks.map(track => track.likes.map(user => user.username)), [[], ['bob', 'alice'], []]);

    assert.equal((await post('/album/likeTrack', { user: 'guest', trackId: 'f2' })).status, 403);
    assert.equal((await post('/album/likeTrack', { user: 'nobody', trackId: 'f2' })).status, 404);
    assert.equal((await post('/album/likeTrack', { user: 'bob', trackId: 'nope' })).status, 404);
});

test('rating an album again replaces the rating', async () => {
    await post('/ratings/addRating', { username: 'alice', album_id: ids.first, rating: 2 });
    await post('/ratings/addRating', { username: 'bob', album_id: ids.first, rating: 5 });
    const { body } = await post('/ratings/addRating', { username: 'alice', album_id: ids.first, rating: 4 });

    const ratings = async () => (await get(`/album/${ids.first}`)).body.ratings
        .map(({ user, rating }) => [user.username, rating]);
    assert.deepEqual(await ratings(), [['alice', 4], ['bob', 5]]);

    const update = { username: 'alice', _id: body._id, rating: 1 };
    assert.equal((await request('PUT', '/ratings/updateRating', update)).status, 200);
    assert.deepEqual(await ratings(), [['alice', 1], ['bob', 5]]);
    assert.equal((await request('PUT', '/ratings/updateRating', { ...update, _id: 'bad' })).status, 400);
});

test('invalid ratings are refused', async () => {
    const rate = data => post('/ratings/addRating', { username: 'alice', album_id: ids.first, rating: 3, ...data });

    assert.equal((await rate({ rating: 6 })).status, 400);
    assert.equal((await rate({ rating: '3' })).status, 400);
    assert.equal((await rate({ username: 'guest' })).status, 403);
    assert.equal((await rate({ username: 'nobody' })).status, 404);
    assert.equal((await rate({ album_id: 'nope' })).status, 404);
});

test('adding an album again keeps its ratings and likes', async () => {
    assert.equal((await post('/album/add', newAlbum(ids.first, { user: 'bob' }))).status, 201);

    const { body } = await get(`/album/${ids.first}`);
    assert.equal(body.user.username, 'bob');
    assert.equal(body.ratings.length, 2);
    assert.equal(body.tracks[1].likes.length, 2);
    assert.equal((await get('/album')).body.length, 2);
});

test('albums that cannot be added change nothing', async () => {
    const add = (id, extra) => post('/album/add', newAlbum(id, { isAlbumOfTheWeek: true, ...extra }));

    assert.equal((await add(ids.first, { currentuser: { username: 'guest' } })).status, 403);
    assert.equal((await add(ids.first, { currentuser: undefined })).status, 403);
    assert.equal((await add(ids.first, { user: 'nobody' })).status, 404);
    assert.equal((await add(ids.unknown)).status, 404);
    assert.equal((await add(ids.empty)).status, 404);
    assert.equal((await add('../artist')).status, 400);
    assert.equal((await get('/album/getWeeklyAlbum')).body.album_id, ids.second);
});

test('adding an album that came from Spotify updates that album', async () => {
    const { query } = database.db;
    await query('DELETE FROM albums WHERE album_id = $1', [ids.second]);
    await query(
        `INSERT INTO albums (album_id, musicbrainz_id, title, artist_id, cover) VALUES ('spotify', $1, 'Old', 'mb-Solo', 'old')`,
        [ids.second]
    );
    await query(`INSERT INTO tracks (track_id, album_id, position, name) VALUES ('old', 'spotify', 0, 'Old track')`);

    const { body } = await post('/album/add', newAlbum(ids.second));
    assert.equal(body.album_id, 'spotify');

    const album = (await get('/album/spotify')).body;
    assert.deepEqual([album.title, album.cover, album.user.username], ['Old', 'old', 'alice']);
    assert.deepEqual(album.tracks.map(track => track.name), ['Old track']);
    assert.equal((await get('/album')).body.length, 2);
});

test('albums can be searched', async () => {
    fake.requests.length = 0;
    const { body } = await get('/addNew?q=' + encodeURIComponent('  AC/DC "back" &  '));

    assert.deepEqual(body[0], {
        album_id: ids.first,
        title: 'First Album',
        artist: { id: 'mb-Solo', name: 'Solo' },
        releaseDate: '1999',
        cover: `https://coverartarchive.org/release-group/${ids.first}/front-500`
    });
    const query = fake.requests[0].url.searchParams.get('query');
    assert.ok(query.startsWith('(releasegroup:"AC/DC" OR artist:"AC/DC") AND (releasegroup:"\\"back\\""'), query);
    assert.ok(!query.includes('&'));

    assert.deepEqual((await get('/addNew?q=')).body, []);
    assert.equal(fake.requests.length, 1);
});

test('MusicBrainz is asked again when it is busy', async () => {
    fake.requests.length = 0;
    fake.busy = 2;
    assert.equal((await get('/addNew?q=a')).body.length, 2);
    assert.equal(fake.requests.length, 3);

    fake.busy = Infinity;
    assert.equal((await get('/addNew?q=a')).status, 502);
    fake.busy = 0;
});

test('transactions are retried when CockroachDB asks for it, and rolled back on errors', async () => {
    const insert = client => client.query(`INSERT INTO artists (artist_id, name) VALUES ('retry', 'Retry')`);
    const count = async () => (await database.db.query(`SELECT 1 FROM artists WHERE artist_id = 'retry'`)).rows.length;
    let attempts = 0;

    await assert.rejects(database.db.transaction(async client => {
        await insert(client);
        throw new Error('stop');
    }), /stop/);
    assert.equal(await count(), 0);

    await database.db.transaction(async client => {
        await insert(client);
        if (++attempts < 3) {
            throw Object.assign(new Error('restart transaction'), { code: '40001' });
        }
    });
    assert.equal(attempts, 3);
    assert.equal(await count(), 1);
});
