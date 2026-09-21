import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";
import admin from "npm:firebase-admin@11.11.0";

// Initialize Firebase Admin (Only once per cold start)
if (!admin.apps.length) {
  try {
    const serviceAccount = JSON.parse(Deno.env.get("FIREBASE_SERVICE_ACCOUNT") || "{}");
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount)
    });
    console.log("Firebase Admin initialized");
  } catch (error) {
    console.error("Failed to initialize Firebase Admin:", error.message);
  }
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } }
    );

    const body = await req.json();
    const { action, order_id, order_number, user_id, delivery_boy_id } = body;

    let targetTokens: string[] = [];
    let notificationPayload: any = {};

    console.log(`[NOTIFY] Action: ${action}`);

    if (action === 'new_order') {
      // Get all admins
      const { data: profiles, error: profileError } = await supabaseClient
        .from('profiles')
        .select('id')
        .eq('role', 'admin');
        
      if (profileError) throw profileError;

      const adminIds = profiles.map((p: any) => p.id);
      
      if (adminIds.length > 0) {
        const { data: devices } = await supabaseClient
          .from('user_devices')
          .select('fcm_token')
          .in('user_id', adminIds)
          .eq('is_active', true);
        
        if (devices) {
          targetTokens = devices.map((d: any) => d.fcm_token);
        }
      }

      notificationPayload = {
        notification: {
          title: 'New Order Received',
          body: `A new order #${order_number} has been placed.`
        },
        data: { type: 'new_order', order_id: String(order_id) }
      };

    } else if (action === 'order_assigned') {
      // Get specific delivery boy
      const { data: devices } = await supabaseClient
        .from('user_devices')
        .select('fcm_token')
        .eq('user_id', delivery_boy_id)
        .eq('is_active', true);
        
      if (devices) {
        targetTokens = devices.map((d: any) => d.fcm_token);
      }

      notificationPayload = {
        notification: {
          title: 'New Delivery Assigned',
          body: `Order #${order_number} has been assigned to you.`
        },
        data: { type: 'order_assigned', order_id: String(order_id) }
      };

    } else if (action === 'admin_login') {
      // Get specific admin
      const { data: devices } = await supabaseClient
        .from('user_devices')
        .select('fcm_token')
        .eq('user_id', user_id)
        .eq('is_active', true);
        
      if (devices) {
        targetTokens = devices.map((d: any) => d.fcm_token);
      }

      notificationPayload = {
        notification: {
          title: 'Welcome Back!',
          body: 'You have successfully logged in as Admin.'
        },
        data: { type: 'admin_login' }
      };
    } else {
      throw new Error(`Unknown action: ${action}`);
    }

    console.log(`[NOTIFY] Target tokens found: ${targetTokens.length}`);

    let responseObj = null;

    let fbErrorStr = null;

    if (targetTokens.length > 0) {
      try {
        const response = await admin.messaging().sendEachForMulticast({
          tokens: targetTokens,
          ...notificationPayload
        });
        responseObj = response;
        console.log(`[NOTIFY] Firebase Multicast success: ${response.successCount}, failure: ${response.failureCount}`);
        
        // Log failures if any
        if (response.failureCount > 0) {
            response.responses.forEach((resp: any, idx: number) => {
                if (!resp.success) {
                    console.error(`[NOTIFY] Failed to send to token at index ${idx}:`, resp.error);
                }
            });
        }
      } catch (fbError: any) {
        fbErrorStr = fbError.message;
        console.error('[NOTIFY] Firebase Critical Error:', fbError.message);
      }
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    });
  } catch (error: any) {
    console.error(`[NOTIFY] Error:`, error.message);
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 400,
    });
  }
});
