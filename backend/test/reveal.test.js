const { after, before, test } = require('node:test');
const assert = require('node:assert/strict');
const { startDatabase, ids } = require('./helpers');

let database;
let server;
const cookies = {}; // by username

async function request(username, method, path, body) {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/backend${path}`, {
        method,
        headers: { 'Content-Type': 'application/json', ...(cookies[username] && { Cookie: cookies[username] }) },
        body: body && JSON.stringify(body)
    });
    const [cookie] = response.headers.getSetCookie();
    return { status: response.status, body: await response.json(), cookie: cookie?.split(';')[0] };
}
const get = (username, path) => request(username, 'GET', path);
const post = (username, path, body) => request(username, 'POST', path, body);

const kinds = [
    {
        id: { album_id: ids.first },
        rate: '/ratings/addRating',
        reveal: '/album/reveal',
        paths: ['/album', '/album/year?year=1999', '/album/getWeeklyAlbum', `/album/${ids.first}`],
        replace: () => post('alice', '/album/add', { album_id: ids.second, user: 'alice', isAlbumOfTheWeek: true }),
        list: '/album'
    },
    {
        id: { movie_id: '1' },
        rate: '/movie/rate',
        reveal: '/movie/reveal',
        paths: ['/movie', '/movie/weekly', '/movie/1'],
        replace: () => post('alice', '/movie/add', { movie_id: '2', user: 'alice', isMovieOfTheWeek: true }),
        list: '/movie'
    }
];

// What a user gets to see, which has to be the same everywhere
async function see(username, { paths }) {
    const results = await Promise.all(paths.map(async path => {
        const { body } = await get(username, path);
        const { ratings, averageRating, hiddenRatings, revealedBy } = Array.isArray(body) ? body[0] : body;
        assert.equal(revealedBy, undefined);
        return {
            ratings: ratings.map(({ user, rating }) => `${user.username} ${rating}`),
            average: averageRating,
            hidden: hiddenRatings
        };
    }));
    results.forEach((result, index) => assert.deepEqual(result, results[0], paths[index]));
    return results[0];
}

before(async () => {
    database = await startDatabase();
    await database.db.createTables();
    const app = require('../app');
    await new Promise(resolve => { server = app.listen(0, '127.0.0.1', resolve); });

    const { setPassword } = require('../models/user.model');
    for (const username of ['alice', 'bob', 'carol']) {
        await setPassword(username, `${username} secret`);
        cookies[username] = (await post(null, '/auth/login', { username, password: `${username} secret` })).cookie;
    }
    await post('alice', '/album/add', { album_id: ids.first, user: 'alice', isAlbumOfTheWeek: true });
    await post('alice', '/movie/add', { movie_id: '1', user: 'alice', isMovieOfTheWeek: true });
});

after(async () => {
    await new Promise(resolve => server.close(resolve));
    await database.stop();
});

for (const kind of kinds) {
    test(`ratings of others are hidden until revealed: ${kind.reveal}`, async () => {
        const rate = (username, rating) => post(username, kind.rate, { ...kind.id, rating });

        assert.deepEqual(await see('alice', kind), { ratings: [], average: null, hidden: 0 });

        await rate('alice', 2);
        assert.deepEqual(await see('alice', kind), { ratings: ['alice 2'], average: null, hidden: 0 });
        assert.deepEqual(await see('carol', kind), { ratings: [], average: null, hidden: 1 });

        await rate('bob', 5);
        assert.deepEqual(await see('alice', kind), { ratings: ['alice 2'], average: null, hidden: 1 });
        assert.deepEqual(await see('bob', kind), { ratings: ['bob 5'], average: null, hidden: 1 });

        const { status, body } = await post('alice', kind.reveal, kind.id);
        assert.equal(status, 200);
        assert.deepEqual([body.ratings.length, body.averageRating, body.hiddenRatings], [2, null, 0]);
        assert.equal((await post('alice', kind.reveal, kind.id)).status, 200, 'again changes nothing');

        assert.deepEqual(await see('alice', kind), { ratings: ['alice 2', 'bob 5'], average: null, hidden: 0 });
        assert.deepEqual((await see('bob', kind)).hidden, 1, 'only for the one who revealed them');
        assert.deepEqual((await see('carol', kind)).hidden, 2);
    });

    test(`revealing something that does not exist: ${kind.reveal}`, async () => {
        const [field] = Object.keys(kind.id);
        assert.equal((await post('alice', kind.reveal, { [field]: 'nope' })).status, 404);
        assert.equal((await post('alice', kind.reveal, {})).status, 400);
        assert.equal((await post(null, kind.reveal, kind.id)).status, 401);
    });

    test(`the average shows once something else is the pick of the week: ${kind.list}`, async () => {
        const [id] = Object.values(kind.id);
        const paths = [kind.list, `${kind.list}/${id}`, ...(kind.list === '/album' ? ['/album/year?year=1999'] : [])];
        const getAverages = username => Promise.all(paths.map(async path => {
            const { body } = await get(username, path);
            return (Array.isArray(body) ? body[0] : body).averageRating;
        }));

        assert.deepEqual(await getAverages('alice'), paths.map(() => null));
        assert.equal((await kind.replace()).status, 201);
        assert.deepEqual(await getAverages('alice'), paths.map(() => 3.5));
        assert.deepEqual(await getAverages('carol'), paths.map(() => null), 'not without revealing the ratings');
    });
}
