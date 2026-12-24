const { after, before, beforeEach, test } = require('node:test');
const assert = require('node:assert/strict');
const { startDatabase, fake, ids } = require('./helpers');

let database;
let server;
let cookie; // sent with every request
const cookies = {}; // by username

async function send(method, path, body, headers) {
    return fetch(`http://127.0.0.1:${server.address().port}/backend${path}`, {
        method,
        headers: { 'Content-Type': 'application/json', ...(cookie && { Cookie: cookie }), ...headers },
        body: body && JSON.stringify(body)
    });
}
async function request(method, path, body) {
    const response = await send(method, path, body);
    return { status: response.status, body: await response.json() };
}
const get = path => request('GET', path);
const post = (path, body) => request('POST', path, body);

async function login(username, password) {
    const response = await send('POST', '/auth/login', { username, password });
    const [setCookie] = response.headers.getSetCookie();
    return { status: response.status, body: await response.json(), setCookie, cookie: setCookie?.split(';')[0] };
}

const newAlbum = (id, extra) => ({ album_id: id, user: 'alice', isAlbumOfTheWeek: false, ...extra });

before(async () => {
    database = await startDatabase();
    await database.db.createTables();
    const app = require('../app');
    await new Promise(resolve => { server = app.listen(0, '127.0.0.1', resolve); });

    const { setPassword } = require('../models/user.model');
    for (const username of ['alice', 'bob', 'guest']) {
        await setPassword(username, `${username} secret`);
        cookies[username] = (await login(username, `${username} secret`)).cookie;
    }
});

beforeEach(() => { cookie = cookies.alice; });

after(async () => {
    await new Promise(resolve => server.close(resolve));
    await database.stop();
});

test('the tables can be created again without losing anything', async () => {
    await database.db.createTables();
    assert.equal((await get('/users/getUsernames')).body.length, 3);
});

test('nothing works without logging in', async () => {
    const requests = [
        ['GET', '/album'], ['GET', '/album/getWeeklyAlbum'], ['GET', '/album/getYears'], ['GET', '/album/year'],
        ['GET', `/album/${ids.first}`], ['POST', '/album/add'], ['POST', '/album/likeTrack'], ['POST', '/album/unlikeTrack'],
        ['GET', '/addNew?q=a'], ['GET', '/users/getUsernames'], ['POST', '/users/add'],
        ['POST', '/ratings/addRating'], ['PUT', '/ratings/updateRating'], ['GET', '/something/else']
    ];
    for (const wrong of [undefined, 'session=', 'session=wrong', 'user={"username":"alice"}; loggedin=true']) {
        cookie = wrong;
        for (const [method, path] of requests) {
            const { status, body } = await request(method, path, method === 'GET' ? undefined : { username: 'alice' });
            assert.equal(status, 401, `${method} ${path} with ${wrong}`);
            assert.deepEqual(body, { error: 'You need to log in' });
        }
        assert.equal((await get('/auth/me')).body, null);
    }
});

test('users can log in and out', async () => {
    cookie = undefined;
    const { status, body, ...session } = await login('alice', 'alice secret');
    assert.equal(status, 200);
    assert.deepEqual(Object.keys(body), ['_id', 'username']);
    assert.match(session.setCookie, /HttpOnly/);
    assert.match(session.setCookie, /SameSite=Lax/);
    assert.doesNotMatch(session.setCookie, /Secure/);

    cookie = session.cookie;
    assert.deepEqual((await get('/auth/me')).body, body);
    assert.equal((await get('/album')).status, 200);

    assert.equal((await post('/auth/logout')).status, 200);
    assert.equal((await get('/album')).status, 401);
    assert.equal((await post('/auth/logout')).status, 200);

    cookie = cookies.alice;
    assert.equal((await get('/album')).status, 200, 'other devices stay logged in');
});

test('the cookie is only sent over https when the site uses it', async () => {
    const response = await send('POST', '/auth/login', { username: 'alice', password: 'alice secret' }, {
        'X-Forwarded-Proto': 'https'
    });
    assert.match(response.headers.getSetCookie()[0], /Secure/);
});

test('wrong logins are refused', async () => {
    cookie = undefined;
    for (const [username, password] of [
        ['alice', 'wrong'], ['nobody', 'alice secret'], ['alice', ''], ['alice', { a: 1 }], [undefined, undefined]
    ]) {
        const result = await login(username, password);
        assert.equal(result.status, 401);
        assert.equal(result.cookie, undefined);
    }
});

test('sessions expire and are stored hashed', async () => {
    const { cookie: expiring } = await login('bob', 'bob secret');
    const token = expiring.split('=')[1];
    const { rows } = await database.db.query('SELECT token_hash FROM sessions');
    assert.ok(rows.length > 0 && rows.every(row => row.token_hash !== token));

    const Session = require('../models/session.model');
    assert.equal((await Session.getUser(token)).username, 'bob');
    await database.db.query(
        `UPDATE sessions SET expires_at = now() - INTERVAL '1 second' WHERE token_hash = $1`,
        [require('node:crypto').createHash('sha256').update(token).digest('hex')]
    );
    cookie = expiring;
    assert.equal((await get('/album')).status, 401);

    await login('bob', 'bob secret'); // also removes expired sessions
    assert.equal((await database.db.query('SELECT 1 FROM sessions WHERE expires_at <= now()')).rows.length, 0);
});

test('an empty database', async () => {
    assert.deepEqual((await get('/album')).body, []);
    assert.deepEqual((await get('/album/getYears')).body, []);
    assert.deepEqual((await get('/album/year')).body, []);
    assert.equal((await get('/album/getWeeklyAlbum')).status, 404);
    assert.equal((await get('/album/nope')).status, 404);
});

test('users cannot be added through the site', async () => {
    const user = { username: 'mallory', password: 'some password' };

    for (const who of [cookies.alice, cookies.guest, undefined]) {
        cookie = who;
        for (const path of ['/users/add', '/users', '/auth/first-password', '/auth/login']) {
            const { status } = await send('POST', path, user);
            assert.ok([401, 404].includes(status), `${path} answered ${status}`);
        }
    }
    cookie = cookies.alice;
    assert.deepEqual((await get('/users/getUsernames')).body.map(({ username }) => username), ['alice', 'bob', 'guest']);
});

test('passwords can have any characters', async () => {
    const { setPassword } = require('../models/user.model');
    const user = { username: 'erin', password: '\u5bc6\u7801 \u{1F3B5} ' };

    await setPassword(user.username, user.password);
    assert.equal((await login(user.username, user.password)).status, 200);

    const names = (await get('/users/getUsernames')).body;
    assert.deepEqual(names.map(({ username }) => username), ['alice', 'bob', 'guest', 'erin']);
    assert.deepEqual(Object.keys(names[0]), ['_id', 'username']);
});

test('a new password replaces the old one and logs the user out', async () => {
    const { setPassword } = require('../models/user.model');
    await setPassword('frank', 'first');
    cookie = (await login('frank', 'first')).cookie;
    assert.equal((await get('/album')).status, 200);

    await setPassword('frank', 'second');
    assert.equal((await get('/album')).status, 401);
    assert.equal((await login('frank', 'first')).status, 401);
    assert.equal((await login('frank', 'second')).status, 200);
});

test('passwords are stored hashed, with a different salt each', async () => {
    const { hashPassword } = require('../models/user.model');
    const hashes = [await hashPassword('secret'), await hashPassword('secret')];

    assert.notEqual(hashes[0], hashes[1]);
    const { rows } = await database.db.query('SELECT password_hash FROM users');
    assert.ok(rows.every(row => row.password_hash.startsWith('scrypt$') && !row.password_hash.includes('secret')));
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
    const second = newAlbum(ids.second, { user: 'bob', isAlbumOfTheWeek: 'true' });
    assert.equal((await post('/album/add', second)).status, 201);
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
    for (const username of ['bob', 'alice', 'bob']) {
        cookie = cookies[username];
        assert.equal((await post('/album/likeTrack', { trackId: 'f2' })).status, 200);
    }
    const { tracks } = (await get(`/album/${ids.first}`)).body;
    assert.deepEqual(tracks.map(track => track.likes.map(user => user.username)), [[], ['bob', 'alice'], []]);
    assert.equal((await post('/album/likeTrack', { trackId: 'nope' })).status, 404);
});

test('likes can be taken back, but only your own', async () => {
    const getLikes = async () => (await get(`/album/${ids.first}`)).body.tracks[2].likes.map(user => user.username);

    await post('/album/likeTrack', { trackId: 'f3' });
    cookie = cookies.bob;
    assert.equal((await post('/album/unlikeTrack', { trackId: 'f3' })).status, 200);
    assert.deepEqual(await getLikes(), ['alice']);

    cookie = cookies.alice;
    assert.equal((await post('/album/unlikeTrack', { trackId: 'f3' })).status, 200);
    assert.deepEqual(await getLikes(), []);
});

test('rating an album again replaces the rating', async () => {
    await post('/album/reveal', { album_id: ids.first });
    const rate = rating => post('/ratings/addRating', { album_id: ids.first, rating });
    const ratings = async () => (await get(`/album/${ids.first}`)).body.ratings
        .map(({ user, rating }) => [user.username, rating]);

    await rate(2);
    cookie = cookies.bob;
    await rate(5);
    cookie = cookies.alice;
    const { body } = await rate(4);
    assert.deepEqual(await ratings(), [['alice', 4], ['bob', 5]]);

    const update = { _id: body._id, rating: 1 };
    assert.equal((await request('PUT', '/ratings/updateRating', update)).status, 200);
    assert.deepEqual(await ratings(), [['alice', 1], ['bob', 5]]);
    assert.equal((await request('PUT', '/ratings/updateRating', { ...update, _id: 'bad' })).status, 400);
});

test('albums have an average rating', async () => {
    const albums = (await get('/album')).body;
    assert.deepEqual(albums.map(album => [album.averageRating, album.ratingCount]), [[3, 2], [null, 0]]);
    assert.deepEqual(
        albums.map(album => album.ratings.map(({ user, rating }) => [user.username, rating])),
        [[['alice', 1], ['bob', 5]], []]
    );
});

test('nobody can act as someone else', async () => {
    cookie = cookies.bob;
    const album = async () => (await get(`/album/${ids.first}`)).body;
    await post('/album/reveal', { album_id: ids.first });
    const alices = (await album()).ratings.find(rating => rating.user.username === 'alice');

    assert.equal((await request('PUT', '/ratings/updateRating', { _id: alices._id, rating: 5 })).status, 404);
    await post('/ratings/addRating', { username: 'alice', album_id: ids.first, rating: 3 });
    await post('/album/likeTrack', { user: 'alice', trackId: 'f1' });

    const { ratings, tracks } = await album();
    assert.deepEqual(ratings.map(({ user, rating }) => [user.username, rating]), [['alice', 1], ['bob', 3]]);
    assert.deepEqual(tracks[0].likes.map(user => user.username), ['bob']);
});

test('guests can look but not change anything', async () => {
    cookie = cookies.guest;
    assert.equal((await get('/album')).body.length, 2);
    assert.equal((await post('/ratings/addRating', { album_id: ids.first, rating: 3 })).status, 403);
    assert.equal((await post('/album/likeTrack', { trackId: 'f3' })).status, 403);
    assert.equal((await post('/album/unlikeTrack', { trackId: 'f3' })).status, 403);
    assert.equal((await post('/album/add', newAlbum(ids.first))).status, 403);
});

test('invalid ratings are refused', async () => {
    const rate = data => post('/ratings/addRating', { album_id: ids.first, rating: 3, ...data });

    assert.equal((await rate({ rating: 6 })).status, 400);
    assert.equal((await rate({ rating: '3' })).status, 400);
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

test('MusicBrainz is asked again when it is busy', async t => {
    t.mock.method(console, 'error', () => {}); // the server logs the failure
    fake.requests.length = 0;
    fake.busy = 2;
    assert.equal((await get('/addNew?q=a')).body.length, 2);
    assert.equal(fake.requests.length, 3);

    fake.busy = Infinity;
    assert.equal((await get('/addNew?q=a')).status, 502);
    fake.busy = 0;
});

test('transactions are retried when the database asks for it, and rolled back on errors', async () => {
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
