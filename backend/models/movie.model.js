const db = require('../db');

const SELECT_MOVIES = `
    SELECT
        movies.movie_id,
        movies.title,
        movies.director,
        movies.actors,
        movies.genres,
        movies.runtime,
        movies.overview,
        movies.poster AS cover,
        movies.release_year::TEXT AS "releaseDate",
        movies.is_movie_of_the_week AS "isMovieOfTheWeek",
        (SELECT AVG(rating)::FLOAT8 FROM movie_ratings WHERE movie_ratings.movie_id = movies.movie_id) AS "averageRating",
        (SELECT COUNT(*)::INT4 FROM movie_ratings WHERE movie_ratings.movie_id = movies.movie_id) AS "ratingCount",
        (
            SELECT COALESCE(
                json_agg(json_build_object(
                    '_id', movie_ratings.id,
                    'rating', movie_ratings.rating,
                    'user', json_build_object('_id', raters.id, 'username', raters.username)
                ) ORDER BY movie_ratings.created_at, raters.username),
                '[]'::JSON
            )
            FROM movie_ratings
            JOIN users AS raters ON raters.id = movie_ratings.user_id
            WHERE movie_ratings.movie_id = movies.movie_id
        ) AS ratings,
        ARRAY(
            SELECT user_id::TEXT FROM movie_reveals WHERE movie_reveals.movie_id = movies.movie_id
        ) AS "revealedBy",
        CASE WHEN users.id IS NOT NULL
            THEN json_build_object('_id', users.id, 'username', users.username)
        END AS "user"
    FROM movies
    LEFT JOIN users ON users.id = movies.user_id`;

async function getAll() {
    const { rows } = await db.query(`${SELECT_MOVIES} ORDER BY movies.created_at, movies.movie_id`);
    return rows;
}

async function getById(movieId) {
    const { rows } = await db.query(`${SELECT_MOVIES} WHERE movies.movie_id = $1`, [movieId]);
    return rows[0] || null;
}

async function getWeekly() {
    const { rows } = await db.query(`${SELECT_MOVIES} WHERE movies.is_movie_of_the_week`);
    return rows[0] || null;
}

// Saves a movie from services/tmdb. Adding a movie again updates its details, who picked it
// and whether it's the movie of the week, but keeps its ratings.
// Returns the id of the saved movie, or null if the user doesn't exist.
async function addMovie({ movie, username, isMovieOfTheWeek }) {
    return db.transaction(async client => {
        const { rows: [user] } = await client.query('SELECT id FROM users WHERE username = $1', [username]);

        if (!user) {
            return null;
        }

        if (isMovieOfTheWeek) {
            await client.query('UPDATE movies SET is_movie_of_the_week = false WHERE is_movie_of_the_week');
        }

        await client.query(
            `INSERT INTO movies (movie_id, title, director, actors, genres, runtime, overview, poster,
                release_year, is_movie_of_the_week, user_id)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
             ON CONFLICT (movie_id) DO UPDATE SET
                title = excluded.title,
                director = excluded.director,
                actors = excluded.actors,
                genres = excluded.genres,
                runtime = excluded.runtime,
                overview = excluded.overview,
                poster = excluded.poster,
                release_year = excluded.release_year,
                is_movie_of_the_week = excluded.is_movie_of_the_week,
                user_id = excluded.user_id`,
            [
                movie.id,
                movie.title,
                movie.director,
                movie.actors,
                movie.genres,
                movie.runtime,
                movie.overview,
                movie.poster,
                movie.year,
                isMovieOfTheWeek,
                user.id
            ]
        );
        return movie.id;
    });
}

// Adds the user's rating for a movie, or replaces their earlier one
async function addRating(userId, movieId, rating) {
    const { rows } = await db.query(
        `INSERT INTO movie_ratings (movie_id, user_id, rating) VALUES ($1, $2, $3)
         ON CONFLICT (movie_id, user_id) DO UPDATE SET rating = excluded.rating
         RETURNING id AS "_id", rating`,
        [movieId, userId, rating]
    );
    return rows[0];
}

// Lets the user see the ratings of others from now on
async function reveal(userId, movieId) {
    await db.query(
        'INSERT INTO movie_reveals (user_id, movie_id) VALUES ($1, $2) ON CONFLICT (user_id, movie_id) DO NOTHING',
        [userId, movieId]
    );
}

module.exports = { getAll, getById, getWeekly, addMovie, addRating, reveal };
