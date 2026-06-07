
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error("Missing credentials in .env");
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function run() {
    const email = `admin_${Date.now()}@test.com`;
    const password = 'password123';

    console.log(`Attempting to register: ${email}`);

    // 1. Sign Up
    const { data: authData, error: authError } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { name: 'Admin Candidate', phone: '1234567890' } }
    });

    if (authError) {
        console.error("SignUp Error:", authError);
        return;
    }

    const user = authData.user;
    if (!user) {
        console.error("SignUp succeeded but no user returned (maybe confirm email needed?)");
        return;
    }

    console.log(`User created. ID: ${user.id}`);

    // 2. Wait a bit for trigger to create profile (if any)
    await new Promise(r => setTimeout(r, 2000));

    // 3. Try to update role
    console.log("Attempting to self-promote to admin...");
    const { data, error } = await supabase
        .from('profiles')
        .update({ role: 'admin' })
        .eq('id', user.id)
        .select();

    if (error) {
        console.error("Update failed:", error);
    } else {
        console.log("Update result:", data);
        if (data && data.length > 0 && data[0].role === 'admin') {
            console.log("SUCCESS: User is now admin!");
        } else {
            console.log("Update ran but role might not have changed (check output).");
        }
    }
}

run();
