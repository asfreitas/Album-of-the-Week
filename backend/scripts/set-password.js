// Adds a user, or gives an existing one a new password and logs them out everywhere.
// Usage: npm run set-password -- <username>
const readline = require('readline');
const { Writable } = require('stream');
const db = require('../db');
const User = require('../models/user.model');

// Asks without showing what is typed
function askPassword() {
    const hidden = new Writable({ write: (chunk, encoding, done) => done() });
    const prompt = readline.createInterface({ input: process.stdin, output: hidden, terminal: process.stdin.isTTY });

    process.stdout.write('New password: ');
    return new Promise(resolve => {
        let answer = '';
        prompt.question('', text => {
            answer = text;
            prompt.close();
        });
        prompt.on('close', () => {
            process.stdout.write('\n');
            resolve(answer);
        });
    });
}

async function main() {
    const name = process.argv[2];

    if (!name) {
        throw new Error('Give a username: npm run set-password -- <username>');
    }
    await db.createTables();
    const password = await askPassword();

    if (!password) {
        throw new Error('The password cannot be empty');
    }
    // so that other capitals don't add a second user
    const username = (await User.find(name))?.username ?? name;
    await User.setPassword(username, password);
    console.log(`Saved the password of ${username}`);
}

main()
    .catch(error => {
        console.error(error.message);
        process.exitCode = 1;
    })
    .finally(() => db.pool.end());
