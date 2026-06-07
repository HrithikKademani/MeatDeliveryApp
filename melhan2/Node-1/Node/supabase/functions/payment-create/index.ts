// @ts-nocheck

// Disable JWT verification — security comes from Razorpay keys being server-side only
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
    console.log('payment-create: Incoming request', req.method);

    if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

    try {
        const body = await req.json();
        const { amount, currency = 'INR', receipt } = body;

        console.log('payment-create: amount =', amount, 'currency =', currency);

        const KEY_ID = Deno.env.get('RAZORPAY_KEY_ID') ?? '';
        const KEY_SECRET = Deno.env.get('RAZORPAY_KEY_SECRET') ?? '';

        if (!KEY_ID || !KEY_SECRET) {
            console.error('payment-create: Razorpay keys are missing!');
            return respond({
                success: false,
                error: 'Razorpay keys not configured. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Supabase Dashboard → Settings → Edge Functions → Secrets.'
            });
        }

        if (!amount || isNaN(amount) || Number(amount) <= 0) {
            return respond({ success: false, error: 'Invalid amount.' });
        }

        const credentials = btoa(`${KEY_ID}:${KEY_SECRET}`);

        const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
            method: 'POST',
            headers: {
                'Authorization': `Basic ${credentials}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                amount: Math.round(Number(amount) * 100), // rupees → paise
                currency,
                receipt: receipt ?? `rcpt_${Date.now()}`,
            }),
        });

        const order = await rzpRes.json();
        console.log('payment-create: Razorpay response status:', rzpRes.status);
        console.log('payment-create: Razorpay order:', JSON.stringify(order));

        if (!rzpRes.ok) {
            return respond({
                success: false,
                error: order?.error?.description ?? `Razorpay error (${rzpRes.status})`
            });
        }

        return respond({
            success: true,
            order: order,
            razorpay_order_id: order.id,
            amount: order.amount,
            currency: order.currency,
            key_id: KEY_ID,
        });

    } catch (err) {
        console.error('payment-create: Exception:', err?.message);
        return respond({ success: false, error: err?.message ?? 'Server error' });
    }
});
