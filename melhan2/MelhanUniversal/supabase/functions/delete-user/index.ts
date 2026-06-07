import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function respond(body: object, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: cors });
  }

  if (req.method !== "POST") {
    return respond({ success: false, error: "Method not allowed" }, 405);
  }

  let target_user_id: string;
  try {
    const body = await req.json();
    target_user_id = body.target_user_id;
  } catch {
    return respond({ success: false, error: "Invalid JSON body" }, 400);
  }

  if (!target_user_id) {
    return respond({ success: false, error: "target_user_id is required" }, 400);
  }

  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    return respond({ success: false, error: "Missing Authorization header" }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const token = authHeader.replace("Bearer ", "");
  const { data: { user: caller }, error: callerErr } = await admin.auth.getUser(token);
  if (callerErr || !caller) {
    return respond({ success: false, error: "Invalid or expired session" }, 401);
  }

  const { data: callerProfile } = await admin
    .from("profiles")
    .select("role")
    .eq("id", caller.id)
    .maybeSingle();

  if (callerProfile?.role !== "admin") {
    return respond({ success: false, error: "Unauthorized" }, 403);
  }

  if (caller.id === target_user_id) {
    return respond({ success: false, error: "Cannot delete your own account" }, 400);
  }

  const log: string[] = [];

  // Get order IDs where user was the customer
  const { data: customerOrders } = await admin
    .from("orders")
    .select("id")
    .eq("user_id", target_user_id);

  const orderIds = (customerOrders ?? []).map((o: { id: string }) => o.id);
  log.push("customer_orders:" + orderIds.length);

  // Null out delivery_boy_id on orders assigned to this user as delivery agent
  const { error: e1 } = await admin
    .from("orders")
    .update({ delivery_boy_id: null })
    .eq("delivery_boy_id", target_user_id);
  log.push("delivery_boy_nulled:" + (e1 ? e1.message : "ok"));

  // Delete order child rows
  if (orderIds.length > 0) {
    const { error: e2 } = await admin.from("order_items").delete().in("order_id", orderIds);
    log.push("order_items:" + (e2 ? e2.message : "ok"));

    const { error: e3 } = await admin.from("order_live_location").delete().in("order_id", orderIds);
    log.push("order_live_location:" + (e3 ? e3.message : "ok"));
  }

  // Delete orders, cart, addresses, profile
  const { error: e4 } = await admin.from("orders").delete().eq("user_id", target_user_id);
  log.push("orders:" + (e4 ? e4.message : "ok"));

  const { error: e5 } = await admin.from("cart").delete().eq("user_id", target_user_id);
  log.push("cart:" + (e5 ? e5.message : "ok"));

  const { error: e6 } = await admin.from("addresses").delete().eq("user_id", target_user_id);
  log.push("addresses:" + (e6 ? e6.message : "ok"));

  const { error: e7 } = await admin.from("profiles").delete().eq("id", target_user_id);
  log.push("profiles:" + (e7 ? e7.message : "ok"));

  // Delete auth user — all FKs cleared above
  const { error: deleteErr } = await admin.auth.admin.deleteUser(target_user_id);

  if (deleteErr) {
    return respond({
      success: false,
      error: "Auth delete failed: " + deleteErr.message,
      log,
    }, 400);
  }

  return respond({ success: true, log });
});
