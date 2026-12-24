// Links albums that were added through Spotify to MusicBrainz, and replaces their Spotify covers.
// Albums keep their id, so their ratings and likes stay as they are.
//
//   npm run relink                               link every album that has a clear match
//   npm run relink -- --dry-run                  only show what would change
//   npm run relink -- <album_id> <musicbrainz_id>   link one album by hand
const db = require('../db');
const musicbrainz = require('../services/musicbrainz');

const UNIQUE_VIOLATION = '23505';

// Makes "Déjà Vu (Remastered 2011)" and "deja vu" equal
function normalize(text) {
    const edition = '(?:deluxe|expanded|remaster|anniversary|bonus|edition|special|legacy|explicit|reissue)';
    const simplified = text
        .toLowerCase()
        .replace(new RegExp(`\\s*[([][^)\\]]*${edition}[^)\\]]*[)\\]]`, 'g'), '')
        .replace(new RegExp(`\\s+[-\\u2013]\\s+[^-\\u2013]*${edition}.*$`), '')
        .normalize('NFKD')
        .replace(/\p{M}/gu, '')
        .replace(/&/g, ' and ');
    const words = simplified.replace(/['\u2019]/g, '').match(/[\p{L}\p{N}]+/gu);

    // titles made of symbols only, such as "( )" or "+"
    return words ? words.join(' ') : text.trim();
}

// Returns the only result that fits, or null if there is none or it isn't clear which one it is
function findMatch(album, results) {
    let matches = results.filter(result =>
        normalize(result.title) === normalize(album.title)
        && [result.artist.name, ...result.artistNames].some(name => normalize(name) === normalize(album.artist))
    );
    const narrowDown = test => {
        if (matches.length > 1 && matches.some(test)) {
            matches = matches.filter(test);
        }
    };
    narrowDown(result => result.year === album.release_year);
    narrowDown(result => result.isStudioAlbum);

    // several albums with the same name, and none of them from the right year
    return matches.length === 1 ? matches[0] : null;
}

function simplifyTitle(title) {
    return title.replace(/\s*[([].*$/, '').replace(/\s+[-\u2013]\s+.*$/, '').trim() || title;
}

// Returns whether a new cover was found
async function link(albumId, musicbrainzId, dryRun) {
    const cover = await musicbrainz.findCover(musicbrainzId);

    if (!dryRun) {
        const { rowCount } = await db.query(
            'UPDATE albums SET musicbrainz_id = $1, cover = COALESCE($2, cover) WHERE album_id = $3',
            [musicbrainzId, cover, albumId]
        );
        if (rowCount === 0) {
            throw new Error(`There is no album with the id ${albumId}`);
        }
    }
    return cover !== null;
}

async function relinkAll({ dryRun = false, log = console.log } = {}) {
    const { rows: albums } = await db.query(
        `SELECT albums.album_id, albums.title, albums.release_year, artists.name AS artist
         FROM albums JOIN artists ON artists.artist_id = albums.artist_id
         WHERE albums.musicbrainz_id IS NULL
         ORDER BY albums.created_at, albums.album_id`
    );
    const counts = { linked: 0, withoutCover: 0, unmatched: 0 };

    for (const album of albums) {
        const name = `"${album.title}" by ${album.artist} (${album.album_id})`;
        const match = findMatch(album, await musicbrainz.searchByTitle(simplifyTitle(album.title), album.artist));

        if (!match) {
            counts.unmatched++;
            log(`NO MATCH  ${name}`);
            continue;
        }
        try {
            const hasCover = await link(album.album_id, match.id, dryRun);
            counts.linked++;
            if (!hasCover) {
                counts.withoutCover++;
            }
            log(`${hasCover ? 'linked  ' : 'NO COVER'}  ${name} -> "${match.title}", ${match.year}`);
        }
        catch (error) {
            if (error.code !== UNIQUE_VIOLATION) {
                throw error;
            }
            counts.unmatched++;
            log(`DUPLICATE ${name}: another album is already linked to "${match.title}"`);
        }
    }
    return counts;
}

async function main() {
    const args = process.argv.slice(2);
    const dryRun = args.includes('--dry-run');
    const [albumId, musicbrainzId] = args.filter(arg => !arg.startsWith('--'));

    await db.createTables();
    musicbrainz.config.attempts = 60; // nobody is waiting for a page to load, so keep trying

    if (albumId) {
        if (!musicbrainzId) {
            throw new Error('Give both the album id and the MusicBrainz release group id');
        }
        const hasCover = await link(albumId, musicbrainzId, dryRun);
        console.log(hasCover ? 'Linked' : 'Linked, but there is no cover for it');
        return;
    }
    console.table(await relinkAll({ dryRun }));
    if (dryRun) {
        console.log('Nothing was changed');
    }
}

if (require.main === module) {
    main()
        .catch(error => {
            console.error('Stopped:', error.message);
            process.exitCode = 1;
        })
        .finally(() => db.pool.end());
}

module.exports = { normalize, findMatch, link, relinkAll };
