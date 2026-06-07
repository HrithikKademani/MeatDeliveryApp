# Project Technical Audit & Migration Architecture

**Date:** February 4, 2026
**Target:** React Native (Expo) + Supabase Serverless

---

## 1. Current Tech Stack Audit

We analyzed the current Web project (`package.json`) to determine compatibility with React Native.

| Library | Status | Mobile Replacement / Strategy |
| :--- | :--- | :--- |
| **`react`** | ✅ Keep | Core library is shared. |
| **`react-dom`** | ❌ **REMOVE** | Replaced by React Native renderer. |
| **`react-router-dom`** | ❌ **REMOVE** | Replace with **`expo-router`** (File-based routing) or `react-navigation`. |
| **`react-leaflet`** | ❌ **REMOVE** | Replace with **`react-native-maps`** (Google Maps/Apple Maps). |
| **`leaflet`** | ❌ **REMOVE** | Not compatible with Native. |
| **`socket.io-client`** | ⚠️ **MIGRATING** | **Strategy:** Drop it. We will use **Supabase Realtime** exclusively, which you are already using in `DeliveryMap.js`. |
| **`@supabase/supabase-js`** | ✅ Keep | Fully compatible with React Native. |
| **`lucide-react`** | ✅ Keep | Use `lucide-react-native` for icons. |
| **`axios`** / `fetch` | ✅ Keep | Standard `fetch` works perfectly in RN. |
| **`localStorage`** | ❌ **REMOVE** | Replace with **`async-storage`** or **`expo-secure-store`** (for tokens). |

---

## 2. Backend Architecture Verification

**Goal:** Remove Node.js/Express Server entirely.

### ✅ Serverless Feasibility
Your current logic is highly event-driven and fits the "Supabase + Edge Functions" model perfectly.
*   **Database:** Supabase PostgreSQL (Already active).
*   **Realtime:** Supabase Channels (Already active for GPS).
*   **Auth:** Supabase Auth (Already active).

### 🔄 Replacing `/api/geocode` Proxy
Currently, your `server.js` proxies geocoding calls to hide logic or caching. In Mobile, we cannot expose API keys if we switch to paid services, but Nominatim is free.
*   **Solution:** Create a Supabase Edge Function `geocode-address`.
*   **Functionality:**
    1.  Receives `address` string.
    2.  Checks a Supabase Database Table `cache_geocoding` (instead of in-memory server cache).
    3.  If missing, fetches from Nominatim/Google.
    4.  Returns coordinates.
*   **Security:** The mobile app calls this function authenticated.

---

## 3. The "Delivery Tracking" Logic (Mobile Translation)

We successfully stabilized the map logic in `DeliveryMap.js` using the **Rule of Three Effects**. Here is how we port it to React Native:

### Effect 1: Destination Resolution
*   **Web:** `useEffect` fetches Shop Coords from DB -> Geocodes Customer Address -> Sets Markers.
*   **Mobile:** Identical logic. The `geocode` function will call your new Edge Function instead of `localhost:5000`.

### Effect 2: GPS Subscription (The "Live" Part)
*   **Web:** `supabase.channel(...).on('postgres_changes'...)`.
*   **Mobile (Delivery App):**
    *   **Foreground:** Use `expo-location` `watchPositionAsync`.
    *   **Background:** Use `expo-task-manager` to send updates even when phone is in pocket.
    *   **Logic:** When location changes -> `supabase.from('order_live_location').update(...)`.
*   **Mobile (Customer App):**
    *   Identical `supabase.channel` subscription logic as Web. No changes needed.

### Effect 3: Dynamic Routing & ETA
*   **Web:** Fetches OSRM route between `currentPos` and `customerCoords`.
*   **Mobile:** Identical. `fetch('https://router.project-osrm.org/...')`.
*   **UI:** Use `<Polyline />` from `react-native-maps` instead of Leaflet.

---

## 4. Payment Strategy via Supabase

**Challenge:** Razorpay requires a `Key Secret` which MUST NOT be in the mobile app code.
**Solution:** Move the `server.js` payment endpoints to Edge Functions.

1.  **Create Order:**
    *   Create Edge Function `create-payment-order`.
    *   It imports `razorpay` (Node.js compatible).
    *   Uses `RAZORPAY_KEY_SECRET` from Supabase Env Vars.
    *   Returns `order_id` to mobile app.
2.  **Verify Payment:**
    *   Create Edge Function `verify-payment`.
    *   Mobile app sends `payment_id` and `signature` to this function.
    *   Function verifies HMAC signature securely.
    *   Function updates `orders` table to `confirmed`.

---

## 5. Migration Roadmap

**Phase 1: Setup & Core (Weeks 1-2)**
1.  Initialize `npx create-expo-app@latest MelhanDelivery`.
2.  Install `expo-router`, `@supabase/supabase-js`, `react-native-maps`, `lucide-react-native`.
3.  Port `supabaseClient.js` (Copy-paste).
4.  Build **Auth Screens** (Login/OTP) – logic handles `AsyncStorage` instead of `localStorage`.

**Phase 2: Data & State (Weeks 3-4)**
1.  Port `Products`, `Cart`, and `Orders` contexts.
2.  Replace `makeRequest` calls to point primarily to Supabase direct queries (RLS protected).
3.  Create Edge Function for `create-order` (migrating the complex `server.js` logic).

**Phase 3: The Map & Tracking (Weeks 5-6)**
1.  Implement `react-native-maps`.
2.  Port `DeliveryMap.js` logic (Copy the `useEffect` hooks, change the Render return).
3.  Implement `expo-location` for the Delivery Boy side.

**Phase 4: Payments & Polish (Weeks 7-8)**
1.  Deploy `create-payment` Edge Function.
2.  Integrate Razorpay React Native SDK.
3.  Upload to Google Play Internal Testing.
