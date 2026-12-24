const path = require('path');

const express = require('express');
const { requireLogin } = require('./routes/helpers/session');
const authRouter = require('./routes/auth');
const albumsRouter = require('./routes/albums');
const usersRouter = require('./routes/users');
const searchRouter = require('./routes/search');
const ratingsRouter = require('./routes/ratings');
const moviesRouter = require('./routes/movies');

const app = express();
const frontend = path.join(__dirname, '../frontend/build');

app.set('trust proxy', 1); // hosts like Render handle https in front of the app
app.use(express.json()); // support json encoded bodies
app.use(express.urlencoded({ extended: true })); // support encoded bodies

app.use('/backend/auth', authRouter);
app.use('/backend', requireLogin); // everything below needs a logged in user
app.use('/backend/album', albumsRouter);
app.use('/backend/users', usersRouter);
app.use('/backend/addNew', searchRouter);
app.use('/backend/ratings', ratingsRouter);
app.use('/backend/movie', moviesRouter);

app.use(express.static(frontend));

app.get('/*', (req, res) => {
    res.sendFile(path.join(frontend, 'index.html'));
});

// https://www.postgresql.org/docs/current/errcodes-appendix.html
const databaseErrors = {
    '22P02': [400, 'Invalid id'],
    '23502': [400, 'A required value is missing'],
    '23503': [404, 'Not found'],
    '23505': [409, 'Already exists']
};

// express only treats this as an error handler when it has four parameters
app.use((error, req, res, next) => {
    if (res.headersSent) {
        return next(error);
    }
    const [status, message] = databaseErrors[error.code] || [error.status || 500, 'Something went wrong'];

    if (status >= 500) {
        console.error(error);
    }
    res.status(status).json({ error: message });
});

module.exports = app;
