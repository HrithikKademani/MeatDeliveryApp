
const supabase = require('./src/lib/supabaseClient');

async function checkUsers() {
    console.log("Fetching profiles...");
    const { data: profiles, error } = await supabase
        .from('profiles')
        .select('*');

    if (error) {
        console.error("Error fetching profiles:", error);
        return;
    }


    console.log(`Found ${profiles.length} profiles.`);
    // console.table(profiles);
    console.log(JSON.stringify(profiles, null, 2));

    // Filter for specific roles
    const admins = profiles.filter(p => p.role === 'admin');

    const deliveryBoys = profiles.filter(p => p.role === 'delivery_boy');
    const customers = profiles.filter(p => p.role === 'customer');

    console.log("\n--- Summary ---");
    console.log(`Admins: ${admins.length}`);
    console.log(`Delivery Boys: ${deliveryBoys.length}`);
    console.log(`Customers: ${customers.length}`);

    if (customers.length > 0 && admins.length === 0) {
        console.log("\nAttempting to promote the first customer to Admin...");
        const candidate = customers[0];
        const { error: updateError } = await supabase
            .from('profiles')
            .update({ role: 'admin' })
            .eq('id', candidate.id);

        if (updateError) {
            console.error("Failed to update role:", updateError);
        } else {
            console.log(`Successfully promoted ${candidate.email || candidate.id} to admin!`);
        }
    }

    if (customers.length > 1 && deliveryBoys.length === 0) {
        console.log("\nAttempting to promote the second customer to Delivery Boy...");
        const candidate = customers[1]; // Use index 1 if available, otherwise reuse 0 if desperate but better not
        const { error: updateError } = await supabase
            .from('profiles')
            .update({ role: 'delivery_boy' })
            .eq('id', candidate.id);

        if (updateError) {
            console.error("Failed to update role:", updateError);
        } else {
            console.log(`Successfully promoted ${candidate.email || candidate.id} to delivery_boy!`);
        }
    }
}

checkUsers();
