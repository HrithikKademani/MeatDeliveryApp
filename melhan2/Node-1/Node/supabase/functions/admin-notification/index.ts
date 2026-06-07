// @ts-nocheck
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const payload = await req.json()
    console.log('Webhook payload received:', payload)

    // Check if it's an insert event for orders
    if (payload.type !== 'INSERT' || payload.table !== 'orders') {
      return new Response(JSON.stringify({ message: 'Ignoring non-insert order event.' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      })
    }

    const orderRecord = payload.record

    // Initialize Supabase Client to query admin tokens
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    // Query for users with 'admin' role and a valid push token
    const { data: admins, error } = await supabase
      .from('profiles')
      .select('expo_push_token')
      .eq('role', 'admin')
      .not('expo_push_token', 'is', null)

    if (error) {
      console.error('Error fetching admin profiles:', error)
      throw error
    }

    if (!admins || admins.length === 0) {
      console.log('No admins with push tokens found.')
      return new Response(JSON.stringify({ message: 'No admins to notify.' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      })
    }

    // Extract valid tokens
    const pushTokens = admins
      .map(admin => admin.expo_push_token)
      .filter(token => token && token.startsWith('ExponentPushToken'))

    if (pushTokens.length === 0) {
      return new Response(JSON.stringify({ message: 'No valid Expo push tokens found.' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      })
    }

    // Prepare push notification messages
    const messages = []
    for (const pushToken of pushTokens) {
      messages.push({
        to: pushToken,
        sound: 'default',
        channelId: 'orders', // Matches the channel created in React Native for Android custom sound
        title: '🔔 New Order Received!',
        body: `Order #${orderRecord.order_number} has been placed for ₹${orderRecord.final_amount}.`,
        data: { orderId: orderRecord.id },
      })
    }

    // Send notifications to Expo API
    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(messages),
    })

    const responseData = await response.json()
    console.log('Expo Push API Response:', responseData)

    return new Response(JSON.stringify({ success: true, expoResponse: responseData }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    })
  } catch (error) {
    console.error('Error in edge function:', error)
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 500,
    })
  }
})
