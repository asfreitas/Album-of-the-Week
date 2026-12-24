// Prints a link with which a user can choose a new password.
// Usage: npm run reset-link -- <username>
const db = require('../db');
const PasswordReset = require('../models/passwordReset.model');
const User = require('../models/user.model');

async function main() {
    const name = process.argv[2];

    if (!name) {
        throw new Error('Give a username: npm run reset-link -- <username>');
    }
    if (!/^https?:\/\//.test(process.env.SITE_URL || '')) {
        throw new Error('Set SITE_URL in backend/.env to the address of the site, like https://example.com');
    }
    const url = new URL('/reset-password', process.env.SITE_URL);

    await db.createTables();
    const user = await User.find(name);

    if (!user) {
        throw new Error(`There is no user called ${name}`);
    }
    const { username } = user;
    const reset = await PasswordReset.create(username);
    // browsers don't send what's behind the #, so the token doesn't end up in logs
    url.hash = reset.token;
    console.log(`Send this link to ${username}. It works once, until ${reset.expires.toLocaleString()}:\n\n${url}\n`);
}

main()
    .catch(error => {
        console.error(error.message);
        process.exitCode = 1;
    })
    .finally(() => db.pool.end());
