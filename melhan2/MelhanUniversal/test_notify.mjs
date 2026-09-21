import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://rrcotqumxtywfwsixuze.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJyY290cXVteHR5d2Z3c2l4dXplIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjgyMjU3NTcsImV4cCI6MjA4MzgwMTc1N30.maq4vdMNbwMzJroz8Z5kXTnHDx38NfKFynZDTAi7H3s';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function run() {
  console.log("Invoking Edge Function...");
  const { data, error } = await supabase.functions.invoke('notify', {
    body: { action: 'admin_login', user_id: '6d630c0c-54b4-4c13-a972-132c114acd48' }
  });
  
  if (error) {
    console.error("Function Error Name:", error.name);
    console.error("Function Error Msg:", error.message);
  } else {
    console.log("Function Success:", data);
  }
}

run();
