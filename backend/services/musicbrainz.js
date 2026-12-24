// Album data comes from MusicBrainz and covers from the Cover Art Archive. Neither needs an API key.
// https://musicbrainz.org/doc/MusicBrainz_API
// https://musicbrainz.org/doc/Cover_Art_Archive/API
const API_URL = 'https://musicbrainz.org/ws/2/';
const COVER_URL = 'https://coverartarchive.org/release-group/';

const config = {
    delay: 1100, // MusicBrainz allows one request per second
    attempts: 12 // about 14 seconds, the relink script waits longer
};

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

// MusicBrainz asks apps to identify themselves with a way to contact the owner
function getUserAgent() {
    const contact = process.env.MUSICBRAINZ_CONTACT;
    return 'album-rating-app/1.0' + (contact ? ` ( ${contact} )` : '');
}

let queue = Promise.resolve();

// Runs requests one at a time, with a pause after each
function enqueue(request) {
    const result = queue.then(request);
    queue = result.catch(() => {}).then(() => wait(config.delay));
    return result;
}

// Returns null if MusicBrainz doesn't know the id
async function get(path, params) {
    const url = `${API_URL}${path}?${new URLSearchParams({ ...params, fmt: 'json' })}`;

    for (let attempt = 1; ; attempt++) {
        const response = await enqueue(() => fetch(url, {
            headers: { 'User-Agent': getUserAgent(), 'Accept': 'application/json' },
            signal: AbortSignal.timeout(15000)
        }));

        if (response.ok) {
            return response.json();
        }
        await response.body?.cancel();

        if (response.status === 404) {
            return null;
        }
        // 503 means it's busy, which can be most of the time. The queue already waits before the next try.
        if (response.status !== 503 || attempt === config.attempts) {
            throw Object.assign(new Error(`MusicBrainz answered with status ${response.status}`), { status: 502 });
        }
    }
}

const quote = text => `"${text.replace(/["\\]/g, '\\$&')}"`;

const getYear = date => Number(/^\d{4}/.exec(date)?.[0]) || null;

function getCoverUrl(id) {
    return `${COVER_URL}${id}/front-500`;
}

// Returns null if there is no cover
async function findCover(id) {
    const url = getCoverUrl(id);

    try {
        const response = await fetch(url, {
            method: 'HEAD',
            redirect: 'manual',
            headers: { 'User-Agent': getUserAgent() },
            signal: AbortSignal.timeout(15000)
        });
        return response.status === 404 ? null : url;
    }
    catch {
        // the archive can't be reached right now, the cover may well be there later
        return url;
    }
}

// Albums by several artists get one combined artist, like "Artist A & Artist B"
function toArtist(credits) {
    if (credits.length === 1) {
        const [{ artist }] = credits;
        return { id: artist.id, name: artist.name };
    }
    return {
        id: credits.map(credit => credit.artist.id).join('/'),
        name: credits.map(credit => credit.name + (credit.joinphrase || '')).join('')
    };
}

function toSearchResult(group) {
    return {
        id: group.id,
        title: group.title,
        artist: toArtist(group['artist-credit']),
        artistNames: group['artist-credit'].flatMap(credit => [credit.name, credit.artist.name]),
        year: getYear(group['first-release-date']),
        isStudioAlbum: group['primary-type'] === 'Album' && !group['secondary-types']?.length,
        cover: getCoverUrl(group.id)
    };
}

async function searchGroups(query, limit) {
    const data = await get('release-group', { query, limit });
    return (data?.['release-groups'] || []).filter(group => group['artist-credit']?.length).map(toSearchResult);
}

// Finds albums and EPs where every word is in the title or artist name
async function search(text) {
    const words = text.split(/\s+/).filter(word => /[\p{L}\p{N}]/u.test(word));

    if (words.length === 0) {
        return [];
    }
    const matches = words.map(word => `(releasegroup:${quote(word)} OR artist:${quote(word)})`);

    return searchGroups(
        [...matches, '(primarytype:album OR primarytype:ep)', 'status:official'].join(' AND '),
        24
    );
}

function searchByTitle(title, artist) {
    return searchGroups(`releasegroup:${quote(title)} AND artist:${quote(artist)}`, 25);
}

const VIDEO = /dvd|blu-ray|vhs|video/i;

function getReleaseTracks(release) {
    return release.media
        .filter(medium => !VIDEO.test(medium.format))
        .flatMap(medium => medium.tracks || [])
        .map(track => ({ id: track.id, name: track.title, length: track.length }));
}

// Albums have many releases. This uses the tracks of the most common version, so without
// the bonus tracks of special editions, and takes the oldest release of that version.
function getTracks(releases) {
    const official = releases.filter(release => release.status === 'Official');
    const candidates = (official.length > 0 ? official : releases)
        .sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'))
        .map(getReleaseTracks)
        .filter(tracks => tracks.length > 0);

    const counts = new Map();
    for (const { length } of candidates) {
        counts.set(length, (counts.get(length) || 0) + 1);
    }
    const [mostCommon] = [...counts].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0] || [];

    return candidates.find(tracks => tracks.length === mostCommon) || [];
}

// Returns null if the album doesn't exist or has no tracks.
// Gets everything in a single request, because MusicBrainz turns many of them away.
async function getAlbum(id) {
    const [data, cover] = await Promise.all([
        get('release', { 'release-group': id, inc: 'recordings release-groups artist-credits', limit: 100 }),
        findCover(id)
    ]);
    const releases = data?.releases || [];
    const tracks = getTracks(releases);

    if (tracks.length === 0) {
        return null;
    }
    const group = releases[0]['release-group'];

    return {
        id: group.id, // differs from the given id if MusicBrainz merged two albums
        title: group.title,
        artist: toArtist(group['artist-credit'] || releases[0]['artist-credit']),
        year: getYear(group['first-release-date']),
        cover,
        tracks
    };
}

module.exports = { config, search, searchByTitle, getAlbum, findCover };
