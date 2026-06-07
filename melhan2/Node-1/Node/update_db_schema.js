require('dotenv').config();
const mysql = require('mysql2/promise');

async function updateSchema() {
    try {
        const connection = await mysql.createConnection({
            host: process.env.DB_HOST || 'localhost',
            user: process.env.DB_USER || 'root',
            password: process.env.DB_PASSWORD || 'root',
            database: process.env.DB_NAME || 'nadeem_beef_db',
            multipleStatements: true
        });

        console.log('Connected to database.');

        // Check if columns exist, if not add them
        const [rows] = await connection.query(`SHOW COLUMNS FROM orders LIKE 'razorpay_payment_id'`);

        if (rows.length === 0) {
            console.log('Adding Razorpay columns...');
            await connection.query(`
                ALTER TABLE orders 
                ADD COLUMN razorpay_order_id VARCHAR(255),
                ADD COLUMN razorpay_payment_id VARCHAR(255),
                ADD COLUMN razorpay_signature VARCHAR(255);
            `);
            console.log('Columns added successfully.');
        } else {
            console.log('Razorpay columns already exist.');
        }

        await connection.end();
    } catch (error) {
        console.error('Schema update failed:', error);
    }
}

updateSchema();
