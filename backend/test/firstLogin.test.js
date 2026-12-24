const { after, before, test } = require('node:test');
const assert = require('node:assert/strict');
const { startDatabase } = require('./helpers');

let database;
let server;
let User;

async function post(path, body) {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/backend${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
    });
    return {
        status: response.status,
        body: await response.json(),
        cookie: response.headers.getSetCookie()[0]?.split(';')[0]
    };
}
const login = (username, password) => post('/auth/login', { username, password });
const choose = (username, password) => post('/auth/first-password', { username, password });

before(async () => {
    database = await startDatabase();
    // a database from before passwords were optional
    await database.db.query(`CREATE TABLE users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        username TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`);
    await database.db.createTables();
    await database.db.createTables();
    const app = require('../app');
    await new Promise(resolve => { server = app.listen(0, '127.0.0.1', resolve); });
    User = require('../models/user.model');
});

after(async () => {
    await new Promise(resolve => server.close(resolve));
    await database.stop();
});

test('users are added once, whatever capitals are used', async () => {
    assert.equal(await User.addWithoutPassword('Andrew'), true);
    assert.equal(await User.addWithoutPassword('Andrew'), false);
    assert.equal(await User.addWithoutPassword('andrew'), false);
    assert.equal((await User.getUsernames()).length, 1);
});

test('someone without a password chooses one on their first login', async () => {
    const attempt = await login('andrew', 'anything');
    assert.deepEqual([attempt.status, attempt.cookie], [409, undefined]);

    assert.equal((await choose('andrew', 'short')).status, 400);

    const { status, body, cookie } = await choose('andrew', 'my password');
    assert.equal(status, 200);
    assert.equal(body.username, 'Andrew');
    assert.deepEqual(Object.keys(body), ['_id', 'username']);
    assert.ok(cookie);

    assert.equal((await login('Andrew', 'my password')).status, 200);
    assert.equal((await login('ANDREW', 'my password')).status, 200);
    assert.equal((await login('Andrew', 'anything')).status, 401);
});

test('a password can only be chosen when there is none', async () => {
    for (const username of ['Andrew', 'andrew', 'nobody', '', undefined, { a: 1 }]) {
        const result = await choose(username, 'other password');
        assert.deepEqual([result.status, result.cookie], [404, undefined]);
    }
    assert.equal((await login('Andrew', 'my password')).status, 200);
});

test('two people who choose at the same time do not overwrite each other', async () => {
    await User.addWithoutPassword('Peter');
    const passwords = ['password one', 'password two'];
    const results = await Promise.all(passwords.map(password => choose('Peter', password)));
    assert.deepEqual(results.map(({ status }) => status).sort(), [200, 404]);

    const winner = results.findIndex(({ status }) => status === 200);
    assert.equal((await login('Peter', passwords[winner])).status, 200);
    assert.equal((await login('Peter', passwords[1 - winner])).status, 401);
});

test('a reset link also works for someone without a password', async () => {
    const PasswordReset = require('../models/passwordReset.model');
    await User.addWithoutPassword('John');
    const { token } = await PasswordReset.create('John');

    assert.equal((await post('/auth/reset-password', { token, password: 'my password' })).status, 200);
    assert.equal((await login('John', 'my password')).status, 200);
    assert.equal((await choose('John', 'other password')).status, 404);
});

test('names that only differ in capitals keep their own password', async () => {
    await User.setPassword('sam', 'lower password');
    await User.setPassword('Sam', 'upper password');

    assert.equal((await login('sam', 'lower password')).body.username, 'sam');
    assert.equal((await login('Sam', 'upper password')).body.username, 'Sam');
    assert.equal((await login('sam', 'upper password')).status, 401);
});
