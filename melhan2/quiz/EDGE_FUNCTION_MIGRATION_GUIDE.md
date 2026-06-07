# Supabase Edge Functions Migration Guide

**Goal:** Transition Geocoding and Payments to Supabase Serverless Architecture.

---

## 1. Database Fix (Urgent)

Run this SQL in your Supabase Dashboard (SQL Editor) to stop the `order_items` crash.

```sql
-- Fix for "null value in column weight" error
ALTER TABLE order_items
ALTER COLUMN weight DROP NOT NULL;
```

---

## 2. Deploy Edge Functions

Run these commands in your project root (where `supabase/` folder will be created).

### A. Initialize & Create
```bash
# 1. Login (if needed)
supabase login

# 2. Link Local Project to Remote
supabase link --project-ref rrcotqumxtywfwsixuze

# 3. Create Functions (Run one by one)
supabase functions new geocode-address
supabase functions new payment-create
supabase functions new payment-verify
```

### B. Add Code
*   Copy the code from `SUPABASE_EDGE_FUNCTIONS.ts` (which I generated) into the respective `index.ts` files inside `./supabase/functions/`.

### C. Set Secrets (Required for Razorpay)
Get your Keys from the Razorpay Dashboard.
```bash
supabase secrets set RAZORPAY_KEY_ID=rzp_live_xxxxxxxx
supabase secrets set RAZORPAY_KEY_SECRET=xxxxxxxxxxxxxx
```

### D. Deploy
```bash
supabase functions deploy --no-verify-jwt
```

---

## 3. Frontend Implementation (Completed)

I have **already updated your frontend code** to use these new functions.

*   **`src/App.js`**: Added `EDGE_API_BASE` pointing to your project.
*   **`src/components/DeliveryMap.js`**: Updated logic to call the Edge Function directly when `geocodeUrl` is provided.

**How to verify:**
1.  Deploy the functions.
2.  Refresh your React App.
3.  Open an Order. The Map should load instantly using the Edge Function (check Network tab for `geocode-address` call).

**Future Note:**
For other endpoints (`/products`, `/cart`), you are currently still relying on `localhost:5000` or the old backend. In **Phase 2**, you will rewrite those to use `supabase.from('products').select()` directly in the frontend, allowing you to fully delete `server.js`.
