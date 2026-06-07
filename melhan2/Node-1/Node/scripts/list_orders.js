
const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');
dotenv.config();

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);

async function listOrders() {
    console.log('Listing Orders from DB...');

    // We can't see all orders with anon key if RLS enabled, unless we are admin.
    // Try to fetch all orders blindly
    const { data: orders, error } = await supabase.from('orders').select('*');

    if (error) {
        console.error('Error fetching orders:', error.message);
    } else {
        console.log(`Found ${orders.length} orders.`);
        orders.forEach(o => {
            console.log(`- Order: ${o.order_number}, ID: ${o.id}, Status: ${o.order_status}, User: ${o.user_id}, Total: ${o.final_amount}`);
        });
    }

    // Check RLS policies if empty?
    // Actually, check valid user IDs?
}

listOrders();
