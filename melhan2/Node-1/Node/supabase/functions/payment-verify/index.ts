// @ts-nocheck

export const config = { auth: false };

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const respond = (payload) => new Response(JSON.stringify(payload), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    status: 200,
});

Deno.serve(async (req) => {
    console.log('payment-verify: Incoming request', req.method);

    if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

    try {
        const {
            razorpay_order_id,
            razorpay_payment_id,
            razorpay_signature,
            db_order_id,
        } = await req.json();

        console.log('payment-verify: verifying payment for db_order_id =', db_order_id);

        const secret = Deno.env.get('RAZORPAY_KEY_SECRET') ?? '';

        if (!secret) {
            return respond({ success: false, error: 'RAZORPAY_KEY_SECRET not configured.' });
        }

        if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
            return respond({ success: false, error: 'Missing required payment fields for verification.' });
        }

        // ── HMAC-SHA256 Signature Verification ──────────────────────────────
        const encoder = new TextEncoder();
        const key = await crypto.subtle.importKey(
            'raw',
            encoder.encode(secret),
            { name: 'HMAC', hash: 'SHA-256' },
            false,
            ['sign']
        );

        const message = `${razorpay_order_id}|${razorpay_payment_id}`;
        const sigBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
        const generatedSig = Array.from(new Uint8Array(sigBuffer))
            .map(b => b.toString(16).padStart(2, '0'))
            .join('');

        console.log('payment-verify: signature match =', generatedSig === razorpay_signature);

        if (generatedSig !== razorpay_signature) {
            return respond({ success: false, error: 'Payment signature verification failed.' });
        }

        // ── Signature valid — update DB order ────────────────────────────────
        const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
        const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

        const dbRes = await fetch(`${SUPABASE_URL}/rest/v1/orders?id=eq.${db_order_id}`, {
            method: 'PATCH',
            headers: {
                'apikey': SERVICE_KEY,
                'Authorization': `Bearer ${SERVICE_KEY}`,
                'Content-Type': 'application/json',
                'Prefer': 'return=minimal',
            },
            body: JSON.stringify({
                payment_status: 'completed',
                order_status: 'confirmed',
                razorpay_payment_id,
                razorpay_order_id,
            }),
        });

        if (!dbRes.ok) {
            const errText = await dbRes.text();
            console.error('payment-verify: DB update failed:', errText);
            return respond({ success: false, error: `DB update failed: ${errText}` });
        }

        console.log('payment-verify: order updated successfully');
        return respond({ success: true });

    } catch (err) {
        console.error('payment-verify: Exception:', err?.message);
        return respond({ success: false, error: err?.message ?? 'Server error' });
    }
});
