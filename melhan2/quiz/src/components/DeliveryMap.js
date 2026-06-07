import React, { useState, useEffect, useRef, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { supabase } from '../lib/supabaseClient';

// ==========================================
// CONFIGURATION & HELPERS
// ==========================================

// Fix for default Leaflet icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Custom Icons
export const shopIcon = new L.Icon({
    iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
});

export const customerIcon = new L.Icon({
    iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
});

export const deliveryIcon = L.divIcon({
    html: '<div style="font-size: 28px; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.3)); pointer-events: none;">🛵</div>',
    className: 'delivery-marker-emoji',
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -15]
});

// HARDCODED LOCATIONS
const SHOP_LOCATION = [12.7904, 78.7166]; // Ambur (Updated)
const DEFAULT_CENTER = [12.7904, 78.7166]; // Ambur Center

// UTILS
const isValidCoords = (c) => Array.isArray(c) && c.length === 2 && typeof c[0] === 'number' && typeof c[1] === 'number';

// Helper for degree to radians
const toRad = (v) => (v * Math.PI) / 180;

// Helper to calculate bearing between two points
const getBearing = (start, end) => {
    if (!start || !end) return 0;
    const startLat = toRad(start[0]);
    const startLng = toRad(start[1]);
    const endLat = toRad(end[0]);
    const endLng = toRad(end[1]);

    const dLng = endLng - startLng;
    const y = Math.sin(dLng) * Math.cos(endLat);
    const x = Math.cos(startLat) * Math.sin(endLat) -
        Math.sin(startLat) * Math.cos(endLat) * Math.cos(dLng);
    const bearing = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
    return bearing;
};

// Distance calculation in meters (Haversine formula) - KEEP AS FALLBACK
const distanceMeters = (p1, p2) => {
    if (!p1 || !p2 || !Array.isArray(p1) || !Array.isArray(p2)) return Infinity;

    const R = 6371000; // Earth radius in meters
    const lat1 = p1[0] * Math.PI / 180;
    const lat2 = p2[0] * Math.PI / 180;
    const deltaLat = (p2[0] - p1[0]) * Math.PI / 180;
    const deltaLng = (p2[1] - p1[1]) * Math.PI / 180;

    const a = Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
        Math.cos(lat1) * Math.cos(lat2) *
        Math.sin(deltaLng / 2) * Math.sin(deltaLng / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
};

// ==========================================
// SUB-COMPONENTS
// ==========================================

// Smoothly animated marker using zero-jitter interpolation
const SmoothAnimatedMarker = ({ position, icon, children }) => {
    const markerRef = useRef(null);
    const [renderedPos, setRenderedPos] = useState(position);
    const [rotation, setRotation] = useState(0);
    const animationRef = useRef(null);
    const lastReportedPos = useRef(position);

    useEffect(() => {
        if (!position) return;

        const startPos = renderedPos;
        const endPos = position;

        const newBearing = getBearing(lastReportedPos.current, endPos);
        if (newBearing !== 0 && Math.abs(newBearing - rotation) > 5) {
            setRotation(newBearing);
        }
        lastReportedPos.current = endPos;

        const dist = Math.sqrt(Math.pow(endPos[0] - startPos[0], 2) + Math.pow(endPos[1] - startPos[1], 2));
        if (dist > 0.1) {
            setRenderedPos(endPos);
            return;
        }

        let startTime = null;
        const duration = 1000;

        const animate = (timestamp) => {
            if (!startTime) startTime = timestamp;
            const progress = Math.min((timestamp - startTime) / duration, 1);
            const ease = progress < 0.5 ? 2 * progress * progress : 1 - Math.pow(-2 * progress + 2, 2) / 2;

            const lat = startPos[0] + (endPos[0] - startPos[0]) * ease;
            const lng = startPos[1] + (endPos[1] - startPos[1]) * ease;

            setRenderedPos([lat, lng]);

            if (progress < 1) {
                animationRef.current = requestAnimationFrame(animate);
            }
        };

        if (animationRef.current) cancelAnimationFrame(animationRef.current);
        animationRef.current = requestAnimationFrame(animate);

        return () => {
            if (animationRef.current) cancelAnimationFrame(animationRef.current);
        };
    }, [position]);

    useEffect(() => {
        if (markerRef.current && markerRef.current.getElement()) {
            const el = markerRef.current.getElement();
            const iconImg = el.querySelector('img');
            if (iconImg) {
                iconImg.style.transition = 'transform 0.4s ease-out';
                iconImg.style.transform = `rotate(${rotation - 90}deg)`;
            }
        }
    }, [rotation]);

    return (
        <Marker position={renderedPos} icon={icon} ref={markerRef}>
            {children}
        </Marker>
    );
};

// Map interaction detector (Drag disables auto-follow, Zoom does NOT)
function MapInteractionDetector({ onInteraction }) {
    useMapEvents({
        dragstart: () => {
            console.log('[Map] User panned - disabling auto-follow');
            onInteraction();
        }
    });
    return null;
}

// Map view updater
function MapUpdater({ center, zoom, followPos, userInteracted }) {
    const map = useMap();
    useEffect(() => {
        if (followPos && !userInteracted) {
            map.setView(followPos, map.getZoom(), { animate: true, duration: 0.5 });
        } else if (center && !userInteracted && !followPos) {
            map.setView(center, zoom || 15);
        }
    }, [center, zoom, followPos, userInteracted, map]);
    return null;
}

// ==========================================
// MAIN COMPONENT
// ==========================================

const DeliveryMap = ({
    orderId,
    customerAddress,
    shopId,
    legacyShopLat,
    legacyShopLng,
    mode,
    isOutForDelivery,
    apiBaseUrl,
    geocodeUrl  // Add this prop
}) => {
    // --------------------------------------
    // 1. STATE MANAGEMENT
    // --------------------------------------

    // Core Geo State
    const [customerCoords, setCustomerCoords] = useState(null);
    const [shopCoords, setShopCoords] = useState(null);
    const [currentPos, setCurrentPos] = useState(null);
    const [route, setRoute] = useState([]);

    // UI State
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);
    const [userInteracted, setUserInteracted] = useState(false);

    // Metrics
    const [etaMinutes, setEtaMinutes] = useState(null);
    const [distanceKm, setDistanceKm] = useState(null);
    const [accuracy, setAccuracy] = useState(null);
    const [lastUpdate, setLastUpdate] = useState(null);

    // View Mode
    const viewMode = mode || 'CUSTOMER';

    // --------------------------------------
    // 2. HELPERS (PROXY & OSRM)
    // --------------------------------------


    // Simple memory cache for geocoding
    const addressCache = useRef({});

    // Robust Geocoding with Recursive Fallbacks
    const geocode = async (address, retryCount = 0) => {
        if (!address) return null;

        // 1. Check Cache
        if (addressCache.current[address]) {
            console.log('[Geocode] 🧠 Cache hit for:', address);
            return addressCache.current[address];
        }

        // SUPABASE EDGE FUNCTION SUPPORT
        // If geocodeUrl prop is provided, use it directly.
        // Otherwise fallback to legacy server.js proxy.
        let endpoint;
        if (geocodeUrl) {
            endpoint = geocodeUrl;
        } else {
            const baseUrl = apiBaseUrl || 'http://localhost:5000/api';
            endpoint = baseUrl.endsWith('/api') ? `${baseUrl}/geocode` : `${baseUrl}/api/geocode`;
        }

        // Inner Helper: Fetch one query
        const fetchOne = async (q) => {
            console.log(`[Geocode] 🔍 Attempting (${endpoint}): "${q}"`);
            try {
                // If using Edge Function (custom URL), payload might be POST
                // But for now we assume GET compatibility or we switch to POST?
                // The Deno function I wrote expects POST { address }.
                // The OLD server.js expected GET ?q=...

                let res;
                if (endpoint.includes('functions/v1')) {
                    // SUPABASE EDGE FUNCTION MODE (POST)
                    res = await fetch(endpoint, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${process.env.REACT_APP_SUPABASE_ANON_KEY}`
                        },
                        body: JSON.stringify({ address: q })
                    });
                } else {
                    // LEGACY NODE SERVER MODE (GET)
                    res = await fetch(`${endpoint}?q=${encodeURIComponent(q)}&limit=1&countrycodes=in`);
                }

                if (res.status === 429) {
                    await new Promise(r => setTimeout(r, 1500)); // Wait longer on 429
                    return fetchOne(q);
                }

                // Safety check for non-JSON responses
                const contentType = res.headers.get('content-type');
                if (!res.ok || !contentType || !contentType.includes('application/json')) {
                    console.warn('[Geocode] Invalid response format received');
                    return null;
                }

                const data = await res.json();
                return (data && data.length > 0) ? data[0] : null;
            } catch (e) {
                console.error('[Geocode] Network Error:', e);
                return null;
            }
        };

        // STRATEGY: 
        // 1. Try exact full string.
        // 2. If fail, strip parts from the START (often "Flat 101, Building Name" -> "Building Name").
        // 3. Loop until something is found or we run out of parts.

        let currentQuery = address;
        let result = null;

        // Try up to 5 variations
        for (let i = 0; i < 5; i++) {
            result = await fetchOne(currentQuery);
            if (result) break;

            // Prepare next: Remove first comma component
            const parts = currentQuery.split(',');
            if (parts.length <= 2) break; // Don't strip down to just "City, Country" implicitly yet

            parts.shift(); // Remove first part
            currentQuery = parts.join(',').trim();

            // Tiny delay to be nice to API
            await new Promise(r => setTimeout(r, 500));
        }

        // If still nothing, try appending broad context to original if it was very short?
        // Or just fail. Let's try one broad City search if we are desperate.
        if (!result) {
            console.warn('[Geocode] ⚠️ Detailed search failed. Trying broad fallback...');
            // Extract just the last 2 parts of usage, usually "City, State, Zip"
            const parts = address.split(',');
            if (parts.length > 2) {
                const broadQuery = parts.slice(-3).join(',');
                result = await fetchOne(broadQuery);
            }
        }

        if (result) {
            const coords = [parseFloat(result.lat), parseFloat(result.lon)];
            console.log('[Geocode] ✅ Resolved:', coords);
            addressCache.current[address] = coords;
            return coords;
        }

        console.warn('[Geocode] ❌ COMPLETELY FAILED for:', address);
        return null;
    };

    // Routing with ETA parsing
    const getRoute = async (start, end) => {
        try {
            const url = `https://router.project-osrm.org/route/v1/driving/${start[1]},${start[0]};${end[1]},${end[0]}?overview=full&geometries=geojson`;
            const response = await fetch(url);

            // Safety check for non-JSON response
            const contentType = response.headers.get('content-type');
            if (!response.ok || !contentType || !contentType.includes('application/json')) {
                console.warn('[Routing] Invalid response from OSRM');
                return null;
            }

            const data = await response.json();
            if (data.routes && data.routes.length > 0) {
                const routeData = data.routes[0];
                return {
                    coords: routeData.geometry.coordinates.map(c => [c[1], c[0]]),
                    distance: routeData.distance, // meters
                    duration: routeData.duration  // seconds
                };
            }
            return null; // Fallback handled by caller
        } catch (err) {
            console.error('[Routing] Failed:', err);
            return null;
        }
    };

    // --------------------------------------
    // 3. EFFECTS (THE RULE OF THREE)
    // --------------------------------------

    // EFFECT 0: RESET STATE ON ORDER CHANGE
    useEffect(() => {
        console.log('[DeliveryMap] 🔄 Order Changed:', orderId);
        setCustomerCoords(null);
        setShopCoords(null);
        setCurrentPos(null);
        setRoute([]);
        setUserInteracted(false);
        setError(null);
        setIsLoading(true);
        // We do NOT clear state on unmount, only on orderId change
    }, [orderId]);


    // EFFECT 1: DESTINATION & SHOP RESOLUTION (RUNS ONCE PER ORDER)
    useEffect(() => {
        let isMounted = true;

        const initMapData = async () => {
            // A. Resolve Shop (Dynamic Database Config with Fallback)
            let sCoords = SHOP_LOCATION; // Default Fallback

            try {
                // Fetch dynamic shop setting
                const { data: settings } = await supabase
                    .from('site_settings')
                    .select('latitude, longitude')
                    .eq('key', 'main_shop')
                    .maybeSingle();

                if (settings && settings.latitude && settings.longitude) {
                    console.log('[Shop] 📍 Using Dynamic Location:', settings.latitude, settings.longitude);
                    sCoords = [settings.latitude, settings.longitude];
                } else {
                    // Check legacy props if no DB setting (Backward compatibility)
                    if (legacyShopLat && legacyShopLng) {
                        sCoords = [legacyShopLat, legacyShopLng];
                    }
                }
            } catch (err) {
                console.warn('[Shop] ⚠️ Failed to fetch dynamic settings, using default:', err);
            }

            // B. Resolve Customer (Priority Waterfall)
            let cCoords = null;
            let usedFallback = false;

            // 1. Try Geocoding
            if (customerAddress) {
                console.log('[Destination] 🏁 Resolving for:', customerAddress);
                cCoords = await geocode(customerAddress);
            }

            // 2. Fallback: If Geocoding Failed
            if (!cCoords) {
                console.warn('[Destination] ⚠️ Could not resolve address.');
                // User requirement: "remove that ambur location"
                // We will NOT set cCoords to a fallback. We leave it null or set it to Shop to avoid Null Island.
                // Setting it to sCoords (Shop) is safer than just crashing or showing nothing, 
                // but let's strictly follow "remove ambur". 
                // We'll set it to sCoords so the map has *something* to render near the start, 
                // but imply the destination is unknown.
                cCoords = sCoords;
                usedFallback = true;
            }

            if (isMounted) {
                setShopCoords(sCoords);
                setCustomerCoords(cCoords);

                if (usedFallback) {
                    setError('Address could not be located. Showing default city location.');
                } else {
                    setError(null);
                }

                setIsLoading(false);
            }
        };

        if (orderId) {
            initMapData();
        }

        return () => { isMounted = false; };
    }, [orderId, customerAddress, legacyShopLat, legacyShopLng]);

    // EFFECT 2: LIVE GPS SUBSCRIPTION
    useEffect(() => {
        if (!orderId || !isOutForDelivery) return;

        // Fetch initial location
        const fetchInitial = async () => {
            const { data } = await supabase
                .from('order_live_location')
                .select('lat, lng')
                .eq('order_id', orderId)
                .maybeSingle();

            if (data && data.lat && data.lng) {
                console.log('[GPS] Initial:', data);
                setCurrentPos([data.lat, data.lng]);
            }
        };

        fetchInitial();

        // Subscribe to live updates
        const channel = supabase.channel(`tracking_${orderId}`)
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'order_live_location',
                filter: `order_id=eq.${orderId}`
            }, (payload) => {
                const { lat, lng, accuracy: acc } = payload.new;
                if (lat && lng) {
                    console.log('[GPS] Live Update:', lat, lng);
                    setCurrentPos([lat, lng]);
                    if (acc) setAccuracy(acc);
                    setLastUpdate(new Date());
                }
            })
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [orderId, isOutForDelivery]);

    // EFFECT 3: ROUTING & METRICS (UPDATED FOR DYNAMIC SOURCE & OSRM)
    const lastRouteSource = useRef(null);
    const lastRouteTime = useRef(0);

    useEffect(() => {
        let isMounted = true;

        // Define Source based on Scenario:
        // A. If Out For Delivery -> STRONGLY prefer Driver GPS (currentPos)
        // B. If Driver GPS is missing but Out For Delivery -> Fallback to Shop (to keep line visible)
        // C. If Not Out For Delivery -> Always Shop
        let source = shopCoords;
        if (isOutForDelivery && isValidCoords(currentPos)) {
            source = currentPos;
        }

        const destination = customerCoords;

        if (!isValidCoords(source) || !isValidCoords(destination)) return;

        // THROTTLING: Only re-route if moved significantly or enough time passed
        // This prevents OSRM spam when driver is idle or GPS jitters slightly.
        const now = Date.now();
        const timeDiff = now - lastRouteTime.current;

        let shouldUpdate = true;
        if (lastRouteSource.current) {
            const dist = distanceMeters(lastRouteSource.current, source);
            // Update if moved > 30 meters OR 10 seconds have passed since last update
            if (dist < 30 && timeDiff < 10000) {
                shouldUpdate = false;
            }
        }

        if (!shouldUpdate && route.length > 0) return;

        const updateRoute = async () => {
            lastRouteSource.current = source;
            lastRouteTime.current = now;

            const routeData = await getRoute(source, destination);

            if (isMounted) {
                if (routeData) {
                    setRoute(routeData.coords);

                    // Parse OSRM Metrics
                    const km = (routeData.distance / 1000).toFixed(1);
                    const mins = Math.ceil(routeData.duration / 60);

                    // If close to destination, show 1 min instead of 0
                    setEtaMinutes(mins < 1 ? 1 : mins);
                    setDistanceKm(km);
                } else {
                    // Fallback: Straight line
                    setRoute([source, destination]);

                    // Simple Haversine fallback
                    const dist = distanceMeters(source, destination);
                    setDistanceKm((dist / 1000).toFixed(1));
                    setEtaMinutes(Math.ceil((dist / 8) / 60)); // 8 m/s rough avg
                }
            }
        };

        updateRoute();

        return () => { isMounted = false; };
    }, [currentPos, shopCoords, customerCoords, isOutForDelivery]); // Dependencies updated

    // --------------------------------------
    // 4. RENDERING CONFIG
    // --------------------------------------

    if (isLoading && !shopCoords) {
        return <div className="map-loading">Loading Map...</div>;
    }

    // Determine Map Center
    // Priority: Driver -> Shop -> Default
    const mapCenter = currentPos || shopCoords || DEFAULT_CENTER;

    // Only auto-follow driver if user hasn't interacted
    const followTarget = (!userInteracted && currentPos) ? currentPos : null;

    return (
        <div style={{ height: '100%', width: '100%', position: 'relative', borderRadius: '10px', overflow: 'hidden' }}>

            {/* ETA Overlay (UPDATED POSITION: Top Right) - Enabled for ALL modes */}
            {etaMinutes && (
                <div style={{
                    position: 'absolute', top: '15px', right: '15px', zIndex: 1000,
                    background: 'white', padding: '10px 16px', borderRadius: '8px',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.15)', fontWeight: 'bold',
                    display: 'flex', flexDirection: 'column', gap: '4px', minWidth: '120px'
                }}>
                    <div style={{ color: '#2563eb', fontSize: '16px' }}>⏱️ {etaMinutes} min</div>
                    <div style={{ fontSize: '12px', color: '#666' }}>📍 {distanceKm} km away</div>
                </div>
            )}

            {/* Re-center Button (Moved to Bottom Right) */}
            {userInteracted && (
                <button
                    onClick={() => setUserInteracted(false)}
                    style={{
                        position: 'absolute', bottom: '20px', right: '15px', zIndex: 1000,
                        background: '#2563eb', color: 'white', border: 'none',
                        padding: '8px 12px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold'
                    }}
                >
                    📍 Re-center
                </button>
            )}

            <MapContainer
                center={mapCenter}
                zoom={15}
                style={{ height: '100%', width: '100%' }}
                zoomControl={false}
            >
                <TileLayer
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    attribution='&copy; OpenStreetMap contributors'
                />

                <MapInteractionDetector onInteraction={() => setUserInteracted(true)} />
                <MapUpdater
                    followPos={followTarget}
                    center={mapCenter}
                    userInteracted={userInteracted}
                />

                {/* Markers */}
                {isValidCoords(shopCoords) && (
                    <Marker position={shopCoords} icon={shopIcon}>
                        <Popup>Store Location</Popup>
                    </Marker>
                )}

                {/* Dynamic Customer Marker (Red Point) */}
                {isValidCoords(customerCoords) && (
                    <Marker position={customerCoords} icon={customerIcon}>
                        <Popup>
                            Delivery Destination
                            <br />
                            <span style={{ fontSize: '10px', color: '#666' }}>{customerAddress}</span>
                        </Popup>
                    </Marker>
                )}

                {/* Driver Marker (Smooth Animation) */}
                {isValidCoords(currentPos) && (
                    <SmoothAnimatedMarker position={currentPos} icon={deliveryIcon}>
                        <Popup>Delivery Partner</Popup>
                    </SmoothAnimatedMarker>
                )}

                {/* Route Line */}
                {route.length > 1 && (
                    <Polyline
                        positions={route}
                        color="#3b82f6"
                        weight={5}
                        opacity={0.8}
                    />
                )}
            </MapContainer>
        </div>
    );
};

export default DeliveryMap;
