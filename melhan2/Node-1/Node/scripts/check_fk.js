
const { Client } = require('pg');
require('dotenv').config();

const connectionString = process.env.DATABASE_URL || `postgresql://${process.env.DB_USER}:${process.env.DB_PASSWORD}@${process.env.DB_HOST}:5432/${process.env.DB_NAME}?sslmode=require`;

const client = new Client({
    connectionString: connectionString,
    ssl: { rejectUnauthorized: false }
});

async function check() {
    try {
        await client.connect();
        const res = await client.query(`
            SELECT conname, confrelid::regclass AS target_table
            FROM pg_constraint
            WHERE conrelid = 'public.orders'::regclass
            AND contype = 'f';
        `);
        console.log('FKs on orders:', res.rows);
    } catch (err) {
        console.error(err);
    } finally {
        await client.end();
    }
}
check();
