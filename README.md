# Album-of-the-Week

`Album-of-the-Week` is a small `React`, `Express` and `Postgres` app for my friends and I to use for cataloging and rating albums that we listen to weekly and discuss. It does the same for a movie of the week. It uses [MusicBrainz](https://musicbrainz.org) for album data, the [Cover Art Archive](https://coverartarchive.org) for covers and [TMDB](https://www.themoviedb.org) for movies.

It is hosted at http://weekly-album.herokuapp.com but may take some time to wake up after sleeping.

Here are some `screenshots` of it in action:

![Rating Demonstration](https://media0.giphy.com/media/3QMujbfVOkDBZp8YhY/giphy.gif?cid=790b76112a1fd27bb70b123990682894581aec755b82c371&rid=giphy.gif&ct=g)

![Like](https://i.imgur.com/1oqn9vo.png)

`Album-of-the-Week` also looks and works great on mobile:

![Mobile](https://i.imgur.com/ZDceEgs.jpg)

## Setup

Needs Node 22.22 or newer and a Postgres database, for example a free one from [Neon](https://neon.com). CockroachDB works too.

1. Run `npm install` in both `frontend` and `backend`.
2. Copy `backend/.env.example` to `backend/.env` and fill in the connection string of the database and a contact address for MusicBrainz. Adding movies also needs a free [TMDB](https://www.themoviedb.org/settings/api) token, everything else works without it.
3. Run `npm run add-users -- <username> <username>` in `backend` with your own name and those of your friends. Everything needs a login. People choose their password the first time they log in, but they can't create an account themselves.
4. Run `npm run build` in `frontend`, then `npm start` in `backend`.

A user called `guest` can look at everything, but can't rate, like or add anything.

Until someone has chosen a password, anyone who knows their name can do it for them. So ask everyone to log in soon after adding them, or send them a reset link (see below) instead of only the address of the site.

Ratings of others stay hidden until you reveal them, for one album or movie at a time. That only changes what you see yourself.

People can change their own password by clicking their name. If someone forgot theirs, run `npm run reset-link -- <username>` in `backend` and send them the link it prints. It lets them choose a new password, works once and expires after 24 hours. Set `SITE_URL` in `backend/.env` to the address of the site first. `set-password` also gives an existing user a new password.

While working on the frontend, run `npm start` in `frontend` next to the backend. It expects the backend on port 80, set `BACKEND_URL` if it runs somewhere else.

`npm test` in `backend` runs the tests on an in-memory database, so it needs no setup.

## Hosting for free

The app runs on [Render](https://render.com) with a database from [Neon](https://neon.com). Neither needs a credit card for this.

1. Create a project on Neon and copy its connection string.
2. Put the connection string in `backend/.env` as `DATABASE_URL`.
3. If there is data in MongoDB, [move it](#moving-existing-data-from-mongodb) now, while the new database is still empty. Otherwise add everyone with `npm run add-users -- <username> <username>`.
4. On Render, choose New > Blueprint and select this repository. It reads `render.yaml` and asks for `DATABASE_URL`, `MUSICBRAINZ_CONTACT` and `TMDB_TOKEN`. Variables that are added to `render.yaml` later have to be filled in under Environment.

Render deploys again after each push to `main`. The app sleeps after 15 minutes without visitors, and then takes about a minute to wake up.

To add friends later or make a reset link, run `add-users` or `reset-link` on your own computer. They use the same database.

### Moving existing data from MongoDB

Set both `MONGO_URI` and `DATABASE_URL` in `backend/.env` and run `npm run migrate` in `backend`. It needs an empty database, only reads from MongoDB, and lists anything it couldn't copy. Passwords are hashed as they are copied and keep working.

### Replacing Spotify covers

Albums that were added through Spotify still have a Spotify cover after moving them. To link them to MusicBrainz and get new covers, run this in `backend`:

1. `npm run relink -- --dry-run` shows what would change.
2. `npm run relink` saves it.
3. `npm run relink -- <album_id> <musicbrainz_id>` links an album that had no clear match. The MusicBrainz id is in the address of its release group page.
