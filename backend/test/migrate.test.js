const { after, before, test } = require('node:test');
const assert = require('node:assert/strict');
const { ObjectId } = require('mongodb');
const { startDatabase } = require('./helpers');

let database;
const id = () => new ObjectId();
const [alice, bob, nopass, deleted] = [id(), id(), id(), id()];
const [first, second, duplicate, orphan] = [id(), id(), id(), id()];

const docs = {
    users: [
        { _id: alice, username: 'alice', password: 'secret', albums: [] },
        { _id: bob, username: 'bob', password: 'hunter2', albums: [] },
        { _id: nopass, username: 'nopass' }
    ],
    artists: [
        { _id: id(), artist_id: 'ar1', name: 'Old name', genres: [] },
        { _id: id(), artist_id: 'ar1', name: 'Artist', genres: ['rock'] },
        { _id: id(), name: 'No id' }
    ],
    albums: [
        {
            _id: first, album_id: 'a1', title: 'First', artist_id: 'ar1', tracks_array: ['t2', 't1', 'gone'],
            cover: 'http://cover', releaseDate: '1999', isAlbumOfTheWeek: true, user: alice, popularity: 40
        },
        {
            _id: second, album_id: 'a2', title: 'Second', artist_id: 'missing', tracks_array: ['t3'],
            releaseDate: '2005-02-03', isAlbumOfTheWeek: true, user: deleted
        },
        { _id: duplicate, album_id: 'a1', title: 'First', artist_id: 'ar1', tracks_array: ['t1', 't2'], user: bob },
        { _id: orphan, title: 'No id' }
    ],
    tracks: [
        { _id: id(), track_id: 't1', name: 'One', length: 1000, likes: [alice] },
        { _id: id(), track_id: 't2', name: 'Two', length: 2000, likes: [alice, deleted] },
        { _id: id(), track_id: 't3', name: 'Three', likes: [] },
        { _id: id(), track_id: 't1', name: 'One', length: 1000, likes: [bob, alice] },
        { _id: id(), track_id: 'unused', name: 'Unused' }
    ],
    ratings: [
        { _id: id(), user: alice, album: first, rating: 2 },
        { _id: id(), user: bob, album: first, rating: 3 },
        { _id: id(), user: alice, album: duplicate, rating: 5 },
        { _id: id(), user: deleted, album: first, rating: 1 }
    ]
};

before(async () => { database = await startDatabase(); });
after(() => database.stop());

test('copies everything that can be copied', async () => {
    const { migrate } = require('../scripts/migrate-from-mongo');
    const Album = require('../models/album.model');
    const User = require('../models/user.model');

    const { counts, warnings } = await migrate(docs);
    assert.deepEqual(counts, { users: 3, artists: 2, albums: 2, tracks: 3, track_likes: 3, ratings: 2 });
    assert.equal(warnings.length, 12, warnings.join('\n'));

    const album = await Album.getById('a1');
    assert.equal(album.artist.name, 'Artist');
    assert.deepEqual(album.artist.genres, ['rock']);
    assert.equal(album.user.username, 'alice');
    assert.equal(album.releaseDate, '1999');
    assert.deepEqual(
        album.tracks.map(track => [track.name, track.likes.map(user => user.username)]),
        [['Two', ['alice']], ['One', ['alice', 'bob']]]
    );
    assert.deepEqual(
        album.ratings.map(({ user, rating }) => [user.username, rating]).sort(),
        [['alice', 5], ['bob', 3]]
    );

    assert.equal((await Album.getWeekly()).album_id, 'a1');
    const other = await Album.getById('a2');
    assert.equal(other.user, null);
    assert.equal(other.releaseDate, '2005');

    // everyone's existing password still works
    assert.equal((await User.login('alice', 'secret')).username, 'alice');
    assert.equal((await User.login('bob', 'hunter2')).username, 'bob');
    assert.equal(await User.login('bob', 'secret'), null);
    assert.equal(await User.login('nopass', 'undefined'), null);
});

test('refuses to run into a database that already has data', async () => {
    const { migrate } = require('../scripts/migrate-from-mongo');

    await assert.rejects(migrate(docs), /already has data/);
    const { rows } = await database.db.query('SELECT username FROM users');
    assert.equal(rows.length, 3);
});
