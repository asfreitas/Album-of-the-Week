-- Runs on every start, so each statement has to be safe to repeat.
-- Only uses SQL that works on both CockroachDB and Postgres (the tests run on PGlite).

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS artists (
    artist_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    genres TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[]
);

CREATE TABLE IF NOT EXISTS albums (
    album_id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    artist_id TEXT NOT NULL REFERENCES artists (artist_id),
    cover TEXT,
    release_year INT4,
    is_album_of_the_week BOOL NOT NULL DEFAULT false,
    user_id UUID REFERENCES users (id) ON DELETE SET NULL,
    popularity INT4,
    old_popularity INT4,
    genres TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- MusicBrainz release group. Albums that were added through Spotify kept their Spotify id
-- as album_id, and are linked to MusicBrainz by scripts/relink-albums.js
ALTER TABLE albums ADD COLUMN IF NOT EXISTS musicbrainz_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS albums_musicbrainz_idx ON albums (musicbrainz_id);

CREATE INDEX IF NOT EXISTS albums_release_year_idx ON albums (release_year);

-- there can only be one album of the week
CREATE UNIQUE INDEX IF NOT EXISTS albums_one_weekly_idx ON albums (is_album_of_the_week) WHERE is_album_of_the_week;

CREATE TABLE IF NOT EXISTS tracks (
    track_id TEXT PRIMARY KEY,
    album_id TEXT NOT NULL REFERENCES albums (album_id) ON DELETE CASCADE,
    position INT4 NOT NULL,
    name TEXT NOT NULL,
    length_ms INT4
);

CREATE INDEX IF NOT EXISTS tracks_album_idx ON tracks (album_id, position);

CREATE TABLE IF NOT EXISTS track_likes (
    track_id TEXT NOT NULL REFERENCES tracks (track_id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (track_id, user_id)
);

CREATE TABLE IF NOT EXISTS ratings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    album_id TEXT NOT NULL REFERENCES albums (album_id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    rating INT4 NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (album_id, user_id)
);
