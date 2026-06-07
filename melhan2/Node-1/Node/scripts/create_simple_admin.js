
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

async function createAdmin() {
    // 1. Try safe password immediately
    const password = 'admin123';
    let email = 'admin@gmail.com';

    console.log(`\nAttempting to create/promotes user: ${email} with password: ${password}`);

    // Try Login First (in case it exists)
    const { data: loginData, error: loginError } = await supabase.auth.signInWithPassword({
        email,
        password
    });

    if (loginData.user) {
        console.log("Login successful! User already exists.");
        await makeAdmin(loginData.user.id);
        return;
    }

    // Try registering
    const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { name: 'Admin User', phone: '1234567890' } }
    });

    if (signUpError) {
        console.error(`SignUp failed for ${email}:`, signUpError.message);

        if (signUpError.code === 'email_address_invalid') {
            console.log("Supabase rejected 'admin@gmail.com'. Trying 'myadmin@gmail.com'...");
            email = 'myadmin@gmail.com';

            const { data: retryData, error: retryError } = await supabase.auth.signUp({
                email,
                password,
                options: { data: { name: 'Admin User', phone: '1234567890' } }
            });

            if (retryError) {
                console.error(`Retry with ${email} failed:`, retryError.message);
                return;
            }
            if (retryData.user) {
                console.log(`Created fallback user: ${email}`);
                await makeAdmin(retryData.user.id);
                return;
            }
        }
        return;
    }

    if (signUpData.user) {
        console.log(`Created user: ${email}`);
        await makeAdmin(signUpData.user.id);
    }
}

async function makeAdmin(userId) {
    console.log(`Promoting ${userId} to ADMIN...`);

    // 1. Try Update
    const { error: updateError } = await supabase
        .from('profiles')
        .update({ role: 'admin' })
        .eq('id', userId);

    if (!updateError) {
        console.log("Update success!");
    } else {
        console.log("Update failed (maybe profile missing), trying UPSERT...");
        // 2. Try Upsert
        const { error: upsertError } = await supabase
            .from('profiles')
            .upsert({
                id: userId,
                role: 'admin',
                email: 'admin@gmail.com', // Note: this might mismatch if we fell back
                name: 'Admin User'
            });

        if (upsertError) console.error("Upsert failed:", upsertError);
        else console.log("Upsert success! User is now ADMIN.");
    }
}

createAdmin();
