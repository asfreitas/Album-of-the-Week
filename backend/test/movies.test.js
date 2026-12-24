const { after, before, beforeEach, test } = require('node:test');
const assert = require('node:assert/strict');
const { startDatabase, fakeTmdb } = require('./helpers');

let database;
let server;
let cookie;
const cookies = {}; // by username

async function request(method, path, body) {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/backend${path}`, {
        method,
        headers: { 'Content-Type': 'application/json', ...(cookie && { Cookie: cookie }) },
        body: body && JSON.stringify(body)
    });
    return {
        status: response.status,
        body: await response.json(),
        cookie: response.headers.getSetCookie()[0]?.split(';')[0]
    };
}
const get = path => request('GET', path);
const post = (path, body) => request('POST', path, body);
const add = (id, extra) => post('/movie/add', { movie_id: id, user: 'alice', isMovieOfTheWeek: false, ...extra });

before(async () => {
    database = await startDatabase();
    await database.db.createTables();
    process.env.TMDB_TOKEN = 'test-token';
    const app = require('../app');
    await new Promise(resolve => { server = app.listen(0, '127.0.0.1', resolve); });

    const { setPassword } = require('../models/user.model');
    for (const username of ['alice', 'bob', 'guest']) {
        await setPassword(username, `${username} secret`);
        const login = await post('/auth/login', { username, password: `${username} secret` });
        cookies[username] = login.cookie;
    }
});

beforeEach(() => { cookie = cookies.alice; });

after(async () => {
    await new Promise(resolve => server.close(resolve));
    await database.stop();
});

test('movies need a login', async () => {
    cookie = undefined;
    for (const [method, path] of [
        ['GET', '/movie'], ['GET', '/movie/weekly'], ['GET', '/movie/search?q=a'], ['GET', '/movie/1'],
        ['POST', '/movie/add'], ['POST', '/movie/rate']
    ]) {
        assert.equal((await request(method, path)).status, 401, `${method} ${path}`);
    }
});

test('there are no movies at first', async () => {
    assert.deepEqual((await get('/movie')).body, []);
    assert.equal((await get('/movie/weekly')).status, 404);
    assert.equal((await get('/movie/1')).status, 404);
});

test('movies can be searched', async () => {
    fakeTmdb.requests.length = 0;
    const { body } = await get('/movie/search?q=' + encodeURIComponent(' Tom & "Jerry" '));

    assert.deepEqual(body[0], {
        movie_id: '1',
        title: 'First Movie',
        releaseDate: '1999',
        cover: 'https://image.tmdb.org/t/p/w500/first.jpg'
    });
    assert.deepEqual([body[1].releaseDate, body[1].cover], [null, null]);
    assert.equal(fakeTmdb.requests[0].url.searchParams.get('query'), 'Tom & "Jerry"');
    assert.equal(fakeTmdb.requests[0].url.searchParams.get('include_adult'), 'false');
    assert.equal(fakeTmdb.requests[0].headers.Authorization, 'Bearer test-token');

    assert.deepEqual((await get('/movie/search?q=')).body, []);
    assert.equal(fakeTmdb.requests.length, 1);
});

test('movies can be added', async () => {
    assert.deepEqual((await add('1', { isMovieOfTheWeek: true })).body, { movie_id: '1' });

    const { body } = await get('/movie/1');
    const { user, ...movie } = body;
    assert.equal(user.username, 'alice');
    assert.deepEqual(movie, {
        movie_id: '1',
        title: 'First Movie',
        director: 'Ann & Ben',
        actors: ['A', 'B', 'C', 'D', 'E'],
        genres: ['Drama', 'Comedy'],
        runtime: 139,
        overview: 'About something.',
        cover: 'https://image.tmdb.org/t/p/w500/first.jpg',
        releaseDate: '1999',
        isMovieOfTheWeek: true,
        averageRating: null,
        hiddenRatings: 0,
        ratingCount: 0,
        ratings: []
    });
});

test('only one movie is the movie of the week', async () => {
    assert.equal((await add('2', { user: 'bob', isMovieOfTheWeek: true })).status, 201);
    assert.equal((await get('/movie/weekly')).body.movie_id, '2');

    const movies = (await get('/movie')).body;
    assert.deepEqual(movies.map(movie => movie.isMovieOfTheWeek), [false, true]);
    assert.deepEqual([movies[1].director, movies[1].actors, movies[1].runtime, movies[1].overview], [null, [], null, null]);
});

test('the album and movie of the week are separate', async () => {
    assert.equal((await get('/album/getWeeklyAlbum')).status, 404);
    assert.deepEqual((await get('/album')).body, []);
});

test('movies can be rated once per user', async () => {
    const rate = (rating, movie_id = '1') => post('/movie/rate', { movie_id, rating });

    await rate(2);
    cookie = cookies.bob;
    await rate(5);
    cookie = cookies.alice;
    assert.equal((await rate(4)).body.rating, 4);

    await post('/movie/reveal', { movie_id: '1' });
    const { ratings, averageRating, ratingCount } = (await get('/movie/1')).body;
    assert.deepEqual(ratings.map(({ user, rating }) => [user.username, rating]), [['alice', 4], ['bob', 5]]);
    assert.deepEqual([averageRating, ratingCount], [4.5, 2]);
    assert.deepEqual((await get('/movie')).body.map(movie => movie.ratings), [ratings, []]);

    assert.equal((await rate(6)).status, 400);
    assert.equal((await rate(3, 'nope')).status, 404);
});

test('adding a movie again keeps its ratings', async () => {
    assert.equal((await add('1', { user: 'bob' })).status, 201);
    const { user, ratings } = (await get('/movie/1')).body;
    assert.deepEqual([user.username, ratings.length], ['bob', 2]);
    assert.equal((await get('/movie')).body.length, 2);
});

test('movies that cannot be added change nothing', async () => {
    assert.equal((await add('1', { user: 'nobody', isMovieOfTheWeek: true })).status, 404);
    assert.equal((await add('404', { isMovieOfTheWeek: true })).status, 404);
    assert.equal((await add('../account')).status, 400);
    assert.equal((await add(undefined)).status, 400);
    assert.equal((await get('/movie/weekly')).body.movie_id, '2');
});

test('guests can look at movies but not change them', async () => {
    cookie = cookies.guest;
    assert.equal((await get('/movie')).body.length, 2);
    assert.equal((await add('1')).status, 403);
    assert.equal((await post('/movie/rate', { movie_id: '1', rating: 3 })).status, 403);
});

test('problems with TMDB are reported', async t => {
    t.mock.method(console, 'error', () => {}); // the server logs the failures
    fakeTmdb.status = 401;
    assert.equal((await get('/movie/search?q=a')).status, 502);
    fakeTmdb.status = 200;

    delete process.env.TMDB_TOKEN;
    assert.equal((await get('/movie/search?q=a')).status, 503);
    assert.equal((await get('/movie')).status, 200, 'saved movies still work');
    process.env.TMDB_TOKEN = 'test-token';
});
