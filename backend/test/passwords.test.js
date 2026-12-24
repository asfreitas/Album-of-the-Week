const { after, before, beforeEach, test } = require('node:test');
const assert = require('node:assert/strict');
const { startDatabase } = require('./helpers');

let database;
let server;
let User;
let PasswordReset;

// Returns the status, the body and the cookie that was set
async function request(method, path, body, cookie) {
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
const post = (path, body, cookie) => request('POST', path, body, cookie);
const login = (username, password) => post('/auth/login', { username, password });
const isLoggedIn = async cookie => (await request('GET', '/album', undefined, cookie)).status === 200;

before(async () => {
    database = await startDatabase();
    await database.db.createTables();
    const app = require('../app');
    await new Promise(resolve => { server = app.listen(0, '127.0.0.1', resolve); });
    User = require('../models/user.model');
    PasswordReset = require('../models/passwordReset.model');
});

beforeEach(async () => {
    await User.setPassword('alice', 'old password');
    await User.setPassword('bob', 'bob password');
});

after(async () => {
    await new Promise(resolve => server.close(resolve));
    await database.stop();
});

test('a reset link sets a new password once', async () => {
    const { cookie: oldSession } = await login('alice', 'old password');
    const { cookie: bob } = await login('bob', 'bob password');
    const { token } = await PasswordReset.create('alice');

    assert.deepEqual((await post('/auth/reset-info', { token })).body, { username: 'alice' });
    assert.equal((await login('alice', 'old password')).status, 200, 'the old password works until the link is used');

    const { status, body, cookie } = await post('/auth/reset-password', { token, password: 'new password' });
    assert.equal(status, 200);
    assert.deepEqual([Object.keys(body), body.username], [['_id', 'username'], 'alice']);
    assert.equal(await isLoggedIn(cookie), true);
    assert.equal(await isLoggedIn(oldSession), false);
    assert.equal(await isLoggedIn(bob), true, 'others stay logged in');

    assert.equal((await login('alice', 'old password')).status, 401);
    assert.equal((await login('alice', 'new password')).status, 200);

    assert.equal((await post('/auth/reset-info', { token })).status, 404);
    assert.equal((await post('/auth/reset-password', { token, password: 'another password' })).status, 404);
    assert.equal((await login('alice', 'new password')).status, 200);
});

test('a reset link that is used twice at the same time works once', async () => {
    const { token } = await PasswordReset.create('alice');
    const results = await Promise.all(['password one', 'password two'].map(password =>
        post('/auth/reset-password', { token, password })
    ));
    assert.deepEqual(results.map(({ status }) => status).sort(), [200, 404]);
});

test('reset links that do not work', async () => {
    const { token: replaced } = await PasswordReset.create('alice');
    const { token: expired } = await PasswordReset.create('alice');
    await database.db.query(`UPDATE password_resets SET expires_at = now() - INTERVAL '1 second'`);

    for (const token of [replaced, expired, 'wrong', '', undefined, null, { a: 1 }]) {
        assert.equal((await post('/auth/reset-info', { token })).status, 404);
        const result = await post('/auth/reset-password', { token, password: 'new password' });
        assert.deepEqual([result.status, result.cookie], [404, undefined]);
    }
    assert.equal((await login('alice', 'old password')).status, 200);
    assert.equal(await PasswordReset.create('nobody'), null);
});

test('reset links last a day and are stored hashed', async () => {
    const { token, expires } = await PasswordReset.create('alice');
    const hours = (expires - Date.now()) / 3600000;
    assert.ok(hours > 23.9 && hours <= 24);

    const { rows } = await database.db.query('SELECT * FROM password_resets');
    assert.equal(rows.length, 1);
    assert.ok(!JSON.stringify(rows).includes(token));
});

test('a reset link stops working when the password is changed in another way', async () => {
    const { token } = await PasswordReset.create('alice');
    await User.setPassword('alice', 'other password');
    assert.equal((await post('/auth/reset-info', { token })).status, 404);
});

test('a password that is too short does not use up the link', async () => {
    const { token } = await PasswordReset.create('alice');

    for (const password of ['1234567', '', undefined, 12345678]) {
        assert.equal((await post('/auth/reset-password', { token, password })).status, 400);
    }
    assert.equal((await post('/auth/reset-password', { token, password: '12345678' })).status, 200);
});

test('users can change their own password', async () => {
    const { cookie: here } = await login('alice', 'old password');
    const { cookie: elsewhere } = await login('alice', 'old password');
    const change = (currentPassword, password, cookie = here) =>
        post('/auth/change-password', { currentPassword, password }, cookie);

    assert.equal((await change('wrong password', 'new password')).status, 403);
    assert.equal((await change(undefined, 'new password')).status, 403);
    assert.equal((await change('old password', 'short')).status, 400);
    assert.equal((await change('old password', 'new password', 'session=wrong')).status, 401);
    assert.equal(await isLoggedIn(elsewhere), true, 'nothing changed yet');

    const { status, cookie } = await change('old password', 'new password');
    assert.equal(status, 200);
    assert.equal(await isLoggedIn(cookie), true);
    assert.equal(await isLoggedIn(here), false);
    assert.equal(await isLoggedIn(elsewhere), false);
    assert.equal((await login('alice', 'old password')).status, 401);
    assert.equal((await login('alice', 'new password')).status, 200);
});

test('guests cannot change the password they share', async () => {
    await User.setPassword('guest', 'guest password');
    const { cookie } = await login('guest', 'guest password');
    const body = { currentPassword: 'guest password', password: 'new password' };

    assert.equal((await post('/auth/change-password', body, cookie)).status, 403);
    assert.equal((await login('guest', 'guest password')).status, 200);
});
