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
    console.log('Webhook payload received:', JSON.stringify(payload))

    // Check if it's an UPDATE event for orders
    if (payload.type !== 'UPDATE' || payload.table !== 'orders') {
      return new Response(JSON.stringify({ message: 'Ignoring non-update order event.' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      })
    }

    const newRecord = payload.record
    const oldRecord = payload.old_record

    // We only care if the delivery_boy_id has changed and is not null
    const newDeliveryBoyId = newRecord.delivery_boy_id
    const oldDeliveryBoyId = oldRecord?.delivery_boy_id

    if (!newDeliveryBoyId || newDeliveryBoyId === oldDeliveryBoyId) {
      console.log('Delivery boy not assigned or unchanged. Ignoring.')
      return new Response(JSON.stringify({ message: 'No new delivery assignment.' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      })
    }

    console.log(`Order assigned to new delivery boy: ${newDeliveryBoyId}`)

    // Initialize Supabase Client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    // Query for the specific delivery boy's token
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('expo_push_token, name')
      .eq('id', newDeliveryBoyId)
      .single()

    if (error) {
      console.error('Error fetching delivery boy profile:', error)
      throw error
    }

    const pushToken = profile?.expo_push_token

    if (!pushToken || !pushToken.startsWith('ExponentPushToken')) {
      console.log('Delivery boy does not have a valid push token.')
      return new Response(JSON.stringify({ message: 'No valid Expo push token found for this user.' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      })
    }

    // Prepare push notification message
    const message = {
      to: pushToken,
      sound: 'default',
      channelId: 'orders', // Using the same channel for the custom tone
      title: '🛵 New Delivery Assigned!',
      body: `Order #${newRecord.order_number} has been assigned to you. Tap to view details.`,
      data: { orderId: newRecord.id, type: 'assignment' },
    }

    // Send notification to Expo API
    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(message),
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
