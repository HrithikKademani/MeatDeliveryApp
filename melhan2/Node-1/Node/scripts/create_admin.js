
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);

const email = 'nadeem_admin@demo.com';

const password = 'password123';
const name = 'Admin User';
const phone = '9999999999';

async function createAdmin() {
    console.log(`Creating admin user: ${email}`);

    // 1. Sign Up
    const { data: authData, error: authError } = await supabase.auth.signUp({
        email,
        password,
        options: {
            data: { name, phone }
        }
    });

    if (authError) {
        console.log('Auth signup info (might already exist):', authError.message);
        // If already exists, we might want to try to update their role
        // But without service_role key, we can't update another user's profile easily via RLS unless we login as them.
        // But wait, if we just signed up, we have the session of the NEW user?
        // If user already exists, signUp returns empty user or error.

        if (authError.message.includes('registered')) {
            console.log('User already exists. Trying to login to update role...');
            const { data: loginData, error: loginError } = await supabase.auth.signInWithPassword({
                email, password
            });

            if (loginError) {
                console.error('Could not login as existing admin to update role:', loginError.message);
                return;
            }

            await updateProfile(loginData.user.id);
            return;
        }
        return;
    }

    if (authData.user) {
        console.log('User created:', authData.user.id);
        await updateProfile(authData.user.id);
    }
}

async function updateProfile(userId) {
    // 2. Insert/Update Profile
    // NOTE: This requires the profiles table to exist!
    const { error: profileError } = await supabase
        .from('profiles')
        .upsert({
            id: userId,
            role: 'admin',
            name: name,
            phone: phone,
            email: email
        });

    if (profileError) {
        console.error('Error updating profile role:', profileError.message);
        if (profileError.message.includes('relation "public.profiles" does not exist')) {
            console.error('CRITICAL: The profiles table does not exist. Please run schema.sql first!');
        }
    } else {
        console.log('Successfully set user as ADMIN.');
    }
}

createAdmin();
