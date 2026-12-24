const path = require('path');

const express = require('express');
const cors = require('cors');
const albumsRouter = require('./routes/albums');
const usersRouter = require('./routes/users');
const searchRouter = require('./routes/search');
const ratingsRouter = require('./routes/ratings');

const app = express();
const frontend = path.join(__dirname, '../frontend/build');

app.use(cors());
app.use(express.json()); // support json encoded bodies
app.use(express.urlencoded({ extended: true })); // support encoded bodies

app.use('/backend/album', albumsRouter);
app.use('/backend/users', usersRouter);
app.use('/backend/addNew', searchRouter);
app.use('/backend/ratings', ratingsRouter);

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
