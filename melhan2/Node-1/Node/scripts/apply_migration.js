
const { Client } = require('pg');
require('dotenv').config();

// Attempt to construct connection string or use defaults
// .env has DB_HOST, DB_USER, DB_PASSWORD, DB_NAME
const connectionString = process.env.DATABASE_URL || `postgresql://${process.env.DB_USER}:${process.env.DB_PASSWORD}@${process.env.DB_HOST}:5432/${process.env.DB_NAME}?sslmode=require`;

console.log("Connecting to database...");

const client = new Client({
    connectionString: connectionString,
    ssl: { rejectUnauthorized: false } // Supabase requires SSL
});

async function runMigration() {
    try {
        await client.connect();
        console.log("Connected.");

        // Read the SQL file content manually or just embed it here for simplicity since we can't easily read file in this environment?
        // Wait, I can read the file using fs.
        const fs = require('fs');
        const path = require('path');
        const fileName = process.argv[2] || 'create_order_items.sql';
        // helper to resolve path correctly whether absolute or relative
        const sqlPath = path.isAbsolute(fileName) ? fileName : path.join(__dirname, fileName);

        if (fs.existsSync(sqlPath)) {
            const sql = fs.readFileSync(sqlPath, 'utf8');
            console.log("Running SQL...");
            await client.query(sql);
            console.log("Migration applied successfully!");
        } else {
            console.error("SQL file not found at:", sqlPath);
        }

    } catch (err) {
        console.error("Migration failed:", err);
    } finally {
        await client.end();
    }
}

runMigration();
