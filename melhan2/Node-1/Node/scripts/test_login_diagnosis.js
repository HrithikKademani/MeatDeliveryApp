
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);

async function testLogin(email, password) {
    console.log(`\nTesting login for: ${email} ...`);
    const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
    });

    if (error) {
        console.error(`FAILED: ${error.message}`);
        console.error(`Error Code: ${error.code}`); // e.g. 'email_not_confirmed'
        if (error.message.includes("Email not confirmed")) {
            console.log("-> DIAGNOSIS: The email needs to be confirmed before logging in.");
        }
    } else {
        console.log("SUCCESS! Token received.");
        console.log(`User ID: ${data.user.id}`);

        // Check Role
        const { data: profile } = await supabase
            .from('profiles')
            .select('role')
            .eq('id', data.user.id)
            .single();
        console.log(`Role in DB: ${profile?.role}`);
    }
}

async function run() {
    await testLogin('myadmin@gmail.com', 'admin123');
    await testLogin('nadeemqureishi345@gmail.com', 'Limra@beef');
}

run();
