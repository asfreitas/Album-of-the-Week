import { getData } from './fetch';

export function getAlbums(url, token) {
    const headers = isTokenExpired(token) ? undefined : { access_token: token[0] };

    return getData(url, headers);
}

// Converts Spotify search results into the album format used by the app
export function generateAlbum([results]) {
    return results.map(({ id, name, images, artists, release_date }) => {
        const [artwork] = images;
        const [artist] = artists;

        return {
            cover: artwork?.url,
            height: artwork?.height,
            width: artwork?.width,
            artist_id: artist,
            title: name,
            artist: artist.name,
            date: new Date(release_date),
            album_id: id
        };
    });
}

// check if a new token is needed
export function isTokenExpired(token) {
    if (!token || token === 'undefined') {
        return true;
    }
    const [value, expires] = token;

    return value === undefined || new Date(expires) < new Date();
}
