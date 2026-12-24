const { after, before, test } = require('node:test');
const assert = require('node:assert/strict');
const { startDatabase, fake, ids, credit } = require('./helpers');

let database;
let relink;

const result = (title, artist, year, extra) => ({
    title,
    year,
    artist: { name: artist },
    artistNames: [artist],
    isStudioAlbum: true,
    ...extra
});

before(async () => {
    database = await startDatabase();
    await database.db.createTables();
    relink = require('../scripts/relink-albums');
});
after(() => database.stop());

test('titles are compared without accents, punctuation and edition names', () => {
    const same = [
        ['Déjà Vu (Remastered 2011)', 'deja vu'],
        ['OK Computer - 20th Anniversary Edition', 'OK Computer'],
        ['Simon & Garfunkel', 'Simon and Garfunkel'],
        ["Don\u2019t Stop [Deluxe]", "Don't Stop"],
        ['( )', '( )']
    ];
    const different = [['Weezer (Blue Album)', 'Weezer'], ['+', '-'], ['IV', 'V'], ['椎名林檎', '宇多田ヒカル']];

    same.forEach(([a, b]) => assert.equal(relink.normalize(a), relink.normalize(b), a));
    different.forEach(([a, b]) => assert.notEqual(relink.normalize(a), relink.normalize(b), a));
});

test('only clear matches are used', () => {
    const album = { title: 'Weezer', artist: 'Weezer', release_year: 2001 };
    const match = results => relink.findMatch(album, results);

    assert.equal(match([result('Weezer', 'Weezer', 1994), result('Weezer', 'Weezer', 2001)]).year, 2001);
    assert.equal(match([result('Weezer', 'Weezer', 1994), result('Weezer', 'Weezer', 2008)]), null);
    assert.equal(match([result('Weezer', 'Weezer', 1994)]).year, 1994);
    assert.equal(match([result('Weezer', 'Somebody Else', 2001)]), null);
    assert.equal(match([result('Pinkerton', 'Weezer', 2001)]), null);

    const live = result('Weezer', 'Weezer', 2001, { isStudioAlbum: false });
    assert.equal(match([live, result('Weezer', 'Weezer', 2001)]).isStudioAlbum, true);
    assert.equal(match([]), null);
});

test('albums get their new cover and keep their id', async () => {
    const { db } = database;
    await db.query(`INSERT INTO artists (artist_id, name) VALUES ('ar', 'Solo')`);
    await db.insertRows(db, 'albums', ['album_id', 'title', 'artist_id', 'cover', 'release_year'], [
        ['old1', 'First Album (Deluxe Edition)', 'ar', 'spotify', 2010],
        ['old2', 'First Album', 'ar', 'spotify', 1999],
        ['old3', 'Something Else', 'ar', 'spotify', 2000]
    ]);
    const albums = async () => (await db.query(
        'SELECT album_id, musicbrainz_id, cover FROM albums ORDER BY album_id'
    )).rows.map(Object.values);
    const untouched = [['old1', null, 'spotify'], ['old2', null, 'spotify'], ['old3', null, 'spotify']];
    const cover = `https://coverartarchive.org/release-group/${ids.first}/front-500`;
    const lines = [];
    const log = line => lines.push(line);

    await relink.relinkAll({ dryRun: true, log });
    assert.deepEqual(await albums(), untouched);

    lines.length = 0;
    assert.deepEqual(await relink.relinkAll({ log }), { linked: 1, withoutCover: 0, unmatched: 2 });
    // the PGlite server drops its connection after an SQL error, so give the pool time to notice
    await new Promise(resolve => setTimeout(resolve, 100));
    assert.deepEqual(await albums(), [['old1', ids.first, cover], ...untouched.slice(1)]);
    assert.match(lines[1], /^DUPLICATE/);
    assert.match(lines[2], /^NO MATCH/);

    // by hand, with an album that has no cover: the old one stays
    assert.equal(await relink.link('old3', ids.second), false);
    assert.deepEqual((await albums())[2], ['old3', ids.second, 'spotify']);
    await assert.rejects(relink.link('nope', ids.empty), /no album/);
});

test('albums by several artists can be matched by one of them', async () => {
    fake.searchResults = [{
        id: ids.empty,
        title: 'Together',
        'artist-credit': [credit('One', ' & '), credit('Two')]
    }];
    const { searchByTitle } = require('../services/musicbrainz');
    const results = await searchByTitle('Together', 'One');

    assert.equal(results[0].artist.name, 'One & Two');
    for (const artist of ['One', 'Two', 'One & Two', 'one and two']) {
        assert.ok(relink.findMatch({ title: 'Together', artist, release_year: 2000 }, results), artist);
    }
});
