const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

require('dotenv').config();

if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is not set. Add your CockroachDB connection string to backend/.env');
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// an idle connection dropping shouldn't take the server down, the pool opens a new one
pool.on('error', error => console.error('Database connection error:', error.message));

function query(text, params) {
    return pool.query(text, params);
}

const SERIALIZATION_FAILURE = '40001';
const MAX_ATTEMPTS = 5;

// Runs work(client) in a transaction. CockroachDB can ask for a transaction to be
// retried when it conflicts with another one, so work may be called more than once.
async function transaction(work) {
    const client = await pool.connect();
    let broken;

    try {
        for (let attempt = 1; ; attempt++) {
            try {
                await client.query('BEGIN');
                const result = await work(client);
                await client.query('COMMIT');
                return result;
            }
            catch (error) {
                await client.query('ROLLBACK').catch(rollbackError => { broken = rollbackError; });

                if (broken || error.code !== SERIALIZATION_FAILURE || attempt === MAX_ATTEMPTS) {
                    throw error;
                }
                await new Promise(resolve => setTimeout(resolve, 2 ** attempt * 25 * Math.random()));
            }
        }
    }
    finally {
        client.release(broken);
    }
}

// Inserts many rows with as few statements as possible.
// table, columns and suffix must never come from user input.
async function insertRows(client, table, columns, rows, suffix = '') {
    const chunkSize = 500;

    for (let start = 0; start < rows.length; start += chunkSize) {
        const chunk = rows.slice(start, start + chunkSize);
        const placeholders = chunk.map((_, row) =>
            `(${columns.map((_, column) => `$${row * columns.length + column + 1}`).join(', ')})`
        );
        await client.query(
            `INSERT INTO ${table} (${columns.join(', ')}) VALUES ${placeholders.join(', ')} ${suffix}`,
            chunk.flat()
        );
    }
}

async function createTables() {
    const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8').replace(/--.*$/gm, '');

    for (const statement of schema.split(';')) {
        if (statement.trim()) {
            await query(statement);
        }
    }
}

module.exports = { pool, query, transaction, insertRows, createTables };
