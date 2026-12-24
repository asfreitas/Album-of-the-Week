# Album-of-the-Week

`Album-of-the-Week` is a a small `React`, `Express` and `CockroachDB` app for my friends and I to use for cataloging and rating albums that we listen to weekly and discuss. It uses [MusicBrainz](https://musicbrainz.org) for album data and the [Cover Art Archive](https://coverartarchive.org) for covers.

It is hosted at http://weekly-album.herokuapp.com but may take some time to wake up after sleeping.

Here are some `screenshots` of it in action:

![Rating Demonstration](https://media0.giphy.com/media/3QMujbfVOkDBZp8YhY/giphy.gif?cid=790b76112a1fd27bb70b123990682894581aec755b82c371&rid=giphy.gif&ct=g)

![Like](https://i.imgur.com/1oqn9vo.png)

`Album-of-the-Week` also looks and works great on mobile:

![Mobile](https://i.imgur.com/ZDceEgs.jpg)

## Setup

Needs Node 22.22 or newer and a CockroachDB database.

1. Run `npm install` in both `frontend` and `backend`.
2. Copy `backend/.env.example` to `backend/.env` and fill in the CockroachDB connection string and a contact address for MusicBrainz.
3. Run `npm run set-password -- <username>` in `backend` to add yourself. Everything needs a login, so repeat this for each friend.
4. Run `npm run build` in `frontend`, then `npm start` in `backend`.

A user called `guest` can look at everything, but can't rate, like or add anything. `set-password` also gives an existing user a new password.

While working on the frontend, run `npm start` in `frontend` next to the backend. It expects the backend on port 80, set `BACKEND_URL` if it runs somewhere else.

`npm test` in `backend` runs the tests on an in-memory database, so it needs no setup.

### Moving existing data from MongoDB

Set both `MONGO_URI` and `DATABASE_URL` in `backend/.env` and run `npm run migrate` in `backend`. It needs an empty CockroachDB database, only reads from MongoDB, and lists anything it couldn't copy. Passwords are hashed as they are copied and keep working.

### Replacing Spotify covers

Albums that were added through Spotify still have a Spotify cover after moving them. To link them to MusicBrainz and get new covers, run this in `backend`:

1. `npm run relink -- --dry-run` shows what would change.
2. `npm run relink` saves it.
3. `npm run relink -- <album_id> <musicbrainz_id>` links an album that had no clear match. The MusicBrainz id is in the address of its release group page.
