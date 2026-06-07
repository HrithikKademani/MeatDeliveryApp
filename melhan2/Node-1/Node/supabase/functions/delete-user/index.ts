// @ts-nocheck
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
    if (req.method === 'OPTIONS') {
        return new Response('ok', { headers: corsHeaders });
    }

    try {
        const supabaseAdmin = createClient(
            Deno.env.get('SUPABASE_URL'),
            Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
        );

        const { userId } = await req.json();

        if (!userId) {
            return new Response(JSON.stringify({ error: 'userId is required' }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                status: 400,
            });
        }

        // Verify caller is admin
        const authHeader = req.headers.get('Authorization');
        if (!authHeader) {
            return new Response(JSON.stringify({ error: 'No auth token' }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                status: 401,
            });
        }

        const userClient = createClient(
            Deno.env.get('SUPABASE_URL'),
            Deno.env.get('SUPABASE_ANON_KEY'),
            { global: { headers: { Authorization: authHeader } } }
        );

        const { data: { user: caller } } = await userClient.auth.getUser();
        if (!caller) {
            return new Response(JSON.stringify({ error: 'Unauthorized' }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                status: 401,
            });
        }

        const { data: callerProfile } = await supabaseAdmin
            .from('profiles')
            .select('role')
            .eq('id', caller.id)
            .single();

        if (callerProfile?.role !== 'admin') {
            return new Response(JSON.stringify({ error: 'Forbidden: Admins only' }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                status: 403,
            });
        }

        // Delete all related data first
        const { data: orders } = await supabaseAdmin.from('orders').select('id').eq('user_id', userId);
        if (orders && orders.length > 0) {
            await supabaseAdmin.from('order_items').delete().in('order_id', orders.map((o) => o.id));
        }
        await supabaseAdmin.from('orders').delete().eq('user_id', userId);
        await supabaseAdmin.from('addresses').delete().eq('user_id', userId);
        await supabaseAdmin.from('cart').delete().eq('user_id', userId);
        await supabaseAdmin.from('profiles').delete().eq('id', userId);

        // Finally delete from auth
        const { error: authDeleteErr } = await supabaseAdmin.auth.admin.deleteUser(userId);
        if (authDeleteErr) throw authDeleteErr;

        return new Response(JSON.stringify({ success: true }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            status: 200,
        });

    } catch (err) {
        return new Response(JSON.stringify({ error: err.message || 'Internal server error' }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            status: 500,
        });
    }
});
