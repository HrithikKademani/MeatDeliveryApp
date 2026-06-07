
const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');
dotenv.config();

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);

async function check() {
    console.log('Checking tables...');
    // We can't list tables easily with client unless we query information_schema via RPC, 
    // OR just try to select from order_items.

    const { data, error } = await supabase.from('order_items').select('count', { count: 'exact', head: true });

    if (error) {
        console.error('Error selecting from order_items:', error.message);
        console.log('Table likely does not exist or RLS issue.');
    } else {
        console.log('Success! Table exists. Count:', data); // data is null for head:true usually but success means table exists
    }
}

check();
