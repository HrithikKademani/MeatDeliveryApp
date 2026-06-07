
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

async function checkTables() {
    const tables = ['products', 'profiles', 'orders', 'cart', 'addresses', 'coupons'];

    console.log("Checking table access (via Anon Key)...");

    for (const table of tables) {
        const { data, error } = await supabase.from(table).select('*').limit(1);
        if (error) {
            console.log(`[${table}] ERROR: ${error.message} (Code: ${error.code})`);
        } else {
            console.log(`[${table}] SUCCESS. Found ${data.length} rows.`);
        }
    }
}

checkTables();
