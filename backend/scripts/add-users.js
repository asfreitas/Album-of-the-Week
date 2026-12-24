// Adds users without a password. They choose one the first time they log in.
// Usage: npm run add-users -- <username> <username> ...
const db = require('../db');
const User = require('../models/user.model');

async function main() {
    const usernames = process.argv.slice(2);

    if (usernames.length === 0) {
        throw new Error('Give one or more usernames: npm run add-users -- <username> <username> ...');
    }
    // the first visitor would set the password that all guests share
    if (usernames.some(username => username.toLowerCase() === 'guest')) {
        throw new Error('Add the guest with a password: npm run set-password -- guest');
    }
    await db.createTables();

    for (const username of usernames) {
        const isAdded = await User.addWithoutPassword(username);
        console.log(isAdded ? `Added ${username}` : `${username} already exists`);
    }
}

main()
    .catch(error => {
        console.error(error.message);
        process.exitCode = 1;
    })
    .finally(() => db.pool.end());
