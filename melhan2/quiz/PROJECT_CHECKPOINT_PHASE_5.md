# PROJECT CHECKPOINT: PHASE 5 (STABLE)
**Date:** 2026-02-02
**Status:** STABLE / PRODUCTION-READY
**Architecture Phase:** 5 (Strict Geocoding & Routing)

---

## 1. SYSTEM OVERVIEW & TECH STACK

This document serves as the **Single Source of Truth** for the current architecture.

### **Frontend**
*   **Framework:** React 18
*   **Maps:** `react-leaflet` (Leaflet.js wrapper) v3/v4
*   **State Management:** Local React State (`useState`, `useContext`) + Supabase Realtime
*   **Realtime Updates:** Supabase `postgres_changes` (replacing legacy Socket.io for location)
*   **Build Tool:** Create React App (Webpack)

### **Backend**
*   **Server:** Node.js + Express
*   **Role:** API Proxy & Auth Verification
*   **Critical Endpoint:** `/api/geocode` (Proxies requests to Nominatim to handle CORS & User-Agent requirements)
*   **Database:** Supabase (PostgreSQL)

### **External Services**
*   **Geocoding:** OpenStreetMap Nominatim (via Backend Proxy)
*   **Routing:** OSRM (Open Source Routing Machine) Demo API
*   **Auth:** Supabase Auth

---

## 2. CORE ARCHITECTURE (THE "DELIVERY MAP" LOGIC)

The `DeliveryMap.js` component follows a strict **Rule of Three Effects** architecture to prevent state conflicts and race conditions.

### **Effect 1: Geocoding (Destination Resolution)**
*   **Trigger:** `customerAddress` prop changes.
*   **Responsibility:** Converts address string -> Lat/Lng.
*   **Logic:**
    1.  Checks Memory Cache.
    2.  Calls Backend Proxy (`/api/geocode`).
    3.  **Fallback:** If proxy fails, calls Nominatim Direct (Client-side) as a backup.
    4.  **Strictness:** Sets `customerCoords`. If valid, clears errors. If invalid, sets error state.
*   **Outcome:** Sets `customerCoords` (The Destination).

### **Effect 2: GPS/Realtime (Driver Tracking)**
*   **Trigger:** `orderId` changes.
*   **Responsibility:** Tracks the Delivery Boy.
*   **Logic:**
    1.  **Snapshot:** Fetches last known location from `order_live_location` table.
    2.  **Subscription:** Listens to `postgres_changes` on `order_live_location`.
*   **Outcome:** Sets `currentPos` (Raw GPS) and triggers `resolveDriverCoords` (Unified Position).

### **Effect 3: Routing (The Blue Line)**
*   **Trigger:** `customerCoords` AND `driverCoords` (or `currentPos`) exist.
*   **Responsibility:** Draws the route line.
*   **Logic:**
    1.  Checks if **BOTH** Source and Destination are valid.
    2.  Calls OSRM API.
    3.  Updates `route` state (Polyline) and calculates ETA/Distance.
*   **Outcome:** Visual route on map + ETA Overlay.

### **CONSTRAINT: The Render Gate**
The Map Container **MUST NOT RENDER** until `customerCoords` is valid.
*   **Incorrect:** Rendering map with null destination (Causes "Null Island" or empty blue ocean view).
*   **Correct:** Return `<div className="map-loading">Waiting for destination...</div>` until resolved.

---

## 3. DATA FLOW DIAGRAM (TEXT BASED)

1.  **Order Placement**
    *   **Customer** places order.
    *   `address_text` is saved in `orders` table.

2.  **Assignment & Initialization**
    *   **Admin** assigns Delivery Boy.
    *   **Dashboard** loads `DeliveryMap` component.
    *   **Frontend** receives `order.address`.

3.  **Geocoding Flow**
    *   `DeliveryMap` Effect 1 fires.
    *   **Request:** `GET /api/geocode?q=...` -> **Node Server** -> **Nominatim API**.
    *   **Response:** `[lat, lng]` -> Saved to `customerCoords`.

4.  **Live Tracking Flow**
    *   **Delivery App** captures GPS.
    *   **Write:** Upserts to `order_live_location` table (Supabase).
    *   **Read:** Admin/Customer Map receives `REALTIME` event.
    *   **Update:** Marker moves on map.

---

## 4. THE "IMMUTABLE RULES" (DO NOT BREAK)

These rules are established to prevent regression of fixed bugs.

1.  **No Frontend Direct Geocoding (Primary):** Always use the `/api/geocode` proxy first. Browsers block direct Nominatim calls due to CORS/CORB often.
2.  **User-Agent Mandatory:** The backend proxy MUST send a valid `User-Agent` header to Nominatim, or requests will be blocked (403).
3.  **Graceful Error Handling:** If Supabase returns 406 or Network Error, the map must not crash. Use `try/catch` block inside effects.
4.  **Optimistic UI for GPS:** The Dashboard should reflect the latest known location immediately (from DB Snapshot) while waiting for the socket connection.
5.  **Single Source of Truth for Destination:** The destination comes from the **Order Address**. Do not look for "Destination Lat/Lng" columns in the database. We resolve it dynamically.

---

## 5. CURRENT STATUS CHECKLIST

| Feature | Status | Notes |
| :--- | :--- | :--- |
| **Customer Auth & Orders** | ✅ Stable | Login, Register, Cart, Placement working. |
| **Admin Dashboard** | ✅ Stable | Assignment flow working. |
| **Delivery Boy GPS** | ✅ Stable | Writes to Supabase correctly. |
| **Map Geocoding** | ✅ Stable | Proxy + Fallback implemented. |
| **Map Rendering** | ✅ Stable | Strict Render Gate prevents null errors. |
| **Routing (OSRM)** | ✅ Stable | Polyline draws correctly. |
| **Mobile Responsiveness** | ✅ Stable | Navbar & Layouts adapted. |

---

**End of Checkpoint Report**
*Generated by Antigravity Agent*
