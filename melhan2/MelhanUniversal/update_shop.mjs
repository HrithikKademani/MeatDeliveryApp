import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://rrcotqumxtywfwsixuze.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJyY290cXVteHR5d2Z3c2l4dXplIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjgyMjU3NTcsImV4cCI6MjA4MzgwMTc1N30.maq4vdMNbwMzJroz8Z5kXTnHDx38NfKFynZDTAi7H3s';
const supabase = createClient(supabaseUrl, supabaseKey);

async function run() {
    const shopAddress = "OAR Theatre,Parthiban hospital opposite,near KR Biryani,Flower Garden,Ambur-635802";
    const { error } = await supabase
        .from('site_settings')
        .upsert({
            key: 'main_shop',
            address_text: shopAddress,
            latitude: 12.7904,
            longitude: 78.7166,
            updated_at: new Date()
        }, { onConflict: 'key' });

    if (error) {
        console.error("Error:", error);
    } else {
        console.log("Successfully updated shop address in database!");
    }
}

run();
