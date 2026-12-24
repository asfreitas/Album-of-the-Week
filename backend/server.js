//nodemon -r dotenv/config server.js
require('dotenv').config();

const app = require('./app');
const db = require('./db');

const port = process.env.PORT || 80;

async function start() {
    await db.createTables();
    console.log('Connected to CockroachDB');

    app.listen(port, () => {
        console.log(`Server is running on port: ${port}`);
    });
}

start().catch(error => {
    console.error('Could not start the server:', error);
    process.exit(1);
});
