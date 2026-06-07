
const supabase = require('./src/lib/supabaseClient');
require('dotenv').config();

console.log("Supabase URL:", process.env.SUPABASE_URL); // Don't log key strictly speaking, but for debug
console.log("Supabase Key Length:", process.env.SUPABASE_ANON_KEY ? process.env.SUPABASE_ANON_KEY.length : 0);

async function checkConnection() {
    console.log("Testing connection with 'products' table...");
    const { data, error } = await supabase.from('products').select('*').limit(1);

    if (error) {
        console.error("Error fetching products:", error);
    } else {
        console.log("Products fetch success. Found:", data.length);
    }

    console.log("Testing connection with 'profiles' table...");
    const { data: profiles, error: profileError } = await supabase.from('profiles').select('*').limit(1);

    if (profileError) {
        console.error("Error fetching profiles:", profileError);
    } else {
        console.log("Profiles fetch success. Found:", profiles.length);
    }
}

checkConnection();
