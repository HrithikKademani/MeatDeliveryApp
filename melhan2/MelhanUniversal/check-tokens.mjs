import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://rrcotqumxtywfwsixuze.supabase.co';
const supabaseServiceKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJyY290cXVteHR5d2Z3c2l4dXplIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2ODIyNTc1NywiZXhwIjoyMDgzODAxNzU3fQ.auXa7E3fNLnmW_vniXLQtMQ0j3jxtNQy01OJhAx_GhE';

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function checkTokens() {
    const { data: admins, error } = await supabase
        .from('profiles')
        .select('id, name, role, expo_push_token')
        .in('role', ['admin', 'delivery_boy']);

    if (error) {
        console.error("Error fetching users:", error);
        return;
    }

    console.log(`Found ${admins.length} users.`);
    admins.forEach(admin => {
        console.log(`- Role: ${admin.role} | Name: ${admin.name || admin.id} | Token: ${admin.expo_push_token || 'MISSING'}`);
    });
}

checkTokens();
