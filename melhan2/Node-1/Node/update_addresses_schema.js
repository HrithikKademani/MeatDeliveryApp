const mysql = require('mysql2/promise');
require('dotenv').config();

async function updateAddressSchema() {
    try {
        const connection = await mysql.createConnection({
            host: process.env.DB_HOST || 'localhost',
            user: process.env.DB_USER || 'root',
            password: process.env.DB_PASSWORD || 'root',
            database: process.env.DB_NAME || 'nadeem_beef_db',
            multipleStatements: true
        });

        console.log('Connected to database.');

        // Add state, lat, lng columns and modify city
        // using a safe approach (checking if column exists is harder in raw SQL without stored procedures, 
        // so we'll use a try-catch block for simple ALTERs or ignore errors if they exist, 
        // but cleaner is to just run ALTER IGNORE or separate statements).

        // We will run them one by one to avoid failing the whole batch if one exists.

        const queries = [
            "ALTER TABLE addresses ADD COLUMN state VARCHAR(100) DEFAULT 'Tamil Nadu'",
            "ALTER TABLE addresses ADD COLUMN lat DECIMAL(10, 8)",
            "ALTER TABLE addresses ADD COLUMN lng DECIMAL(11, 8)",
            "ALTER TABLE addresses ALTER COLUMN city DROP DEFAULT"
        ];

        for (const query of queries) {
            try {
                await connection.query(query);
                console.log(`Executed: ${query}`);
            } catch (err) {
                // Ignore "Column already exists" errors (Error 1060)
                if (err.errno === 1060) {
                    console.log(`Skipped (already exists): ${query}`);
                } else {
                    console.error(`Error executing ${query}:`, err.message);
                }
            }
        }

        console.log('Schema update completed.');
        await connection.end();
    } catch (error) {
        console.error('Migration failed:', error);
    }
}

updateAddressSchema();
