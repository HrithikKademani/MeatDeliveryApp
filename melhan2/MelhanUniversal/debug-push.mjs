import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://rrcotqumxtywfwsixuze.supabase.co';
const supabaseServiceKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJyY290cXVteHR5d2Z3c2l4dXplIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2ODIyNTc1NywiZXhwIjoyMDgzODAxNzU3fQ.auXa7E3fNLnmW_vniXLQtMQ0j3jxtNQy01OJhAx_GhE';

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function debugPush() {
    console.log("Checking admin profiles for push tokens...");
    const { data: admins, error } = await supabase
        .from('profiles')
        .select('id, name, role, expo_push_token')
        .eq('role', 'admin');

    if (error) {
        console.error("Error fetching admins:", error);
        return;
    }

    console.log(`Found ${admins.length} admins.`);
    admins.forEach(admin => {
        console.log(`- Admin: ${admin.name || admin.id} | Token: ${admin.expo_push_token || 'MISSING'}`);
    });

    const validTokens = admins.map(a => a.expo_push_token).filter(t => t && t.startsWith('ExponentPushToken'));
    
    if (validTokens.length > 0) {
        console.log("\nAttempting to send a test notification directly to the first valid token...");
        const testMessage = {
            to: validTokens[0],
            sound: 'default',
            title: 'Test Notification',
            body: 'This is a direct test from the debugger.',
        };

        try {
            const response = await fetch('https://exp.host/--/api/v2/push/send', {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'Accept-encoding': 'gzip, deflate',
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(testMessage),
            });
            const result = await response.json();
            console.log("Expo API Response:", result);
        } catch (e) {
            console.error("Error sending to Expo:", e);
        }
    } else {
        console.log("\nNo valid ExponentPushToken found for any admin. This means the app is not saving the token to the database when the admin logs in.");
    }
}

debugPush();
