// Movie data and posters come from TMDB, which needs a free key.
// https://developer.themoviedb.org/docs
const API_URL = 'https://api.themoviedb.org/3/';
const POSTER_URL = 'https://image.tmdb.org/t/p/w500';

// Returns null if TMDB doesn't know the id
async function get(path, params) {
    const token = process.env.TMDB_TOKEN;

    if (!token) {
        throw Object.assign(new Error('TMDB_TOKEN is not set, so movies cannot be looked up'), { status: 503 });
    }
    const response = await fetch(`${API_URL}${path}?${new URLSearchParams(params)}`, {
        headers: { 'Authorization': `Bearer ${token}`, 'Accept': 'application/json' },
        signal: AbortSignal.timeout(15000)
    });

    if (response.ok) {
        return response.json();
    }
    await response.body?.cancel();

    if (response.status === 404) {
        return null;
    }
    throw Object.assign(new Error(`TMDB answered with status ${response.status}`), { status: 502 });
}

const getYear = date => Number(/^\d{4}/.exec(date)?.[0]) || null;

function toMovie(data) {
    return {
        id: String(data.id),
        title: data.title,
        year: getYear(data.release_date),
        poster: data.poster_path ? POSTER_URL + data.poster_path : null
    };
}

async function search(text) {
    const query = text.trim();

    if (!query) {
        return [];
    }
    const data = await get('search/movie', { query, include_adult: false });
    return (data?.results || []).map(toMovie);
}

// Returns null if the movie doesn't exist
async function getMovie(id) {
    const data = await get(`movie/${id}`, { append_to_response: 'credits' });

    if (!data) {
        return null;
    }
    const directors = (data.credits?.crew || []).filter(person => person.job === 'Director');
    const actors = (data.credits?.cast || []).slice(0, 5);

    return {
        ...toMovie(data),
        director: directors.map(person => person.name).join(' & ') || null,
        actors: actors.map(person => person.name),
        genres: (data.genres || []).map(genre => genre.name),
        runtime: data.runtime || null,
        overview: data.overview || null
    };
}

module.exports = { search, getMovie };
