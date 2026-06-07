
const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');
dotenv.config();

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);

async function checkCart() {
    console.log('Checking Cart Table...');

    // 1. Try to select from cart (using anon key might fail if RLS is on and no user)
    // We can't easily check columns without admin access or query info schema if allowed.
    // Let's try to insert a dummy item if we had a user token, but we don't here easily.

    // Check if table exists
    const { count, error } = await supabase.from('cart').select('*', { count: 'exact', head: true });

    if (error) {
        console.error('Error accessing cart:', error);
    } else {
        console.log('Cart table accessible. Row count:', count);
    }
}

checkCart();
