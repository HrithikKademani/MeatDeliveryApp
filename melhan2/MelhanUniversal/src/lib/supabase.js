import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://rrcotqumxtywfwsixuze.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJyY290cXVteHR5d2Z3c2l4dXplIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjgyMjU3NTcsImV4cCI6MjA4MzgwMTc1N30.maq4vdMNbwMzJroz8Z5kXTnHDx38NfKFynZDTAi7H3s';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
    },
});
