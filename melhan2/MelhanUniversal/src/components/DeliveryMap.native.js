import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import { WebView } from 'react-native-webview';
import { supabase } from '../lib/supabase';

// PHASE 2: Geocoding Cache (Memory-only)
const GEO_CACHE = new Map();

/**
 * Stabilized Native Delivery Map
 * Leaflet + OSM + OSRM Implementation
 */
const DeliveryMap = ({ orderId, customerAddress, isOutForDelivery }) => {
    const webViewRef = useRef(null);
    const [shopCoords, setShopCoords] = useState([12.7904, 78.7166]); // Default Ambur
    const [destCoords, setDestCoords] = useState(null);
    const [driverCoords, setDriverCoords] = useState(null);
    const [mapReady, setMapReady] = useState(false);
    const [error, setError] = useState(null);
    const [routeInfo, setRouteInfo] = useState({ distance: '', eta: '' });

    // Advanced Geocoding with Smart Fallbacks and Cache
    const geocodeWithFallbacks = async (address, orderId) => {
        if (!address) return null;

        console.log('[DEBUG] Raw address received:', address);

        if (GEO_CACHE.has(address)) {
            console.log('[Geocode] Cache Hit:', GEO_CACHE.get(address));
            return GEO_CACHE.get(address);
        }

        // Clean up the address
        let query = address.trim();
        if (!query.toLowerCase().includes('india')) query += ', India';
        query = query.replace(/,+/g, ',').replace(/\s+/g, ' ').trim();

        console.log('[DEBUG] Address used for geocode:', query);

        const fetchOne = async (q) => {
            try {
                const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&q=${encodeURIComponent(q)}&limit=3&countrycodes=in`;
                const res = await fetch(url, { headers: { 'User-Agent': 'MelhanUniversal-App-v3' } });
                if (res.status === 429) return 'RATE_LIMIT';

                const data = await res.json();
                console.log(`[Geocode] API Response for "${q}":`, data.length, 'results');

                if (data && data.length > 0) {
                    // Pick the best result — prefer results with higher importance
                    const result = data[0];
                    const lat = parseFloat(result.lat);
                    const lon = parseFloat(result.lon);

                    if (isNaN(lat) || isNaN(lon) || lat < 5 || lat > 38 || lon < 66 || lon > 98) {
                        // Outside India bounds
                        console.error('[Geocode] Outside India bounds:', lat, lon);
                        return null;
                    }

                    console.log('[Geocode] Selected:', [lat, lon], '-', result.display_name);
                    return [lat, lon];
                }
                return null;
            } catch (e) {
                console.error('[Geocode] Fetch error:', e);
                return null;
            }
        };

        // Strategy 1: Try full address
        let result = await fetchOne(query);

        // Strategy 2: Remove the first part (house number/landmark) — keep city/pincode
        if (!result || result === 'RATE_LIMIT') {
            console.log('[Geocode] Full query failed, trying without house details...');
            let parts = address.split(',').map(p => p.trim()).filter(p => p.length > 0);
            // Remove parts from the FRONT (house no, landmark) — keep the end (area, city, pincode)
            while (parts.length > 1 && (!result || result === 'RATE_LIMIT')) {
                parts.shift(); // Remove first part
                let subQuery = parts.join(', ').trim();
                if (subQuery.length < 3) break;
                if (!subQuery.toLowerCase().includes('india')) subQuery += ', India';
                console.log('[Geocode] Trying:', subQuery);
                result = await fetchOne(subQuery);
                await new Promise(r => setTimeout(r, 500));
            }
        }

        // Strategy 3: Try just the pincode if we can extract one (6-digit number)
        if (!result || result === 'RATE_LIMIT') {
            const pincodeMatch = address.match(/\b(\d{6})\b/);
            if (pincodeMatch) {
                console.log('[Geocode] Trying pincode only:', pincodeMatch[1]);
                result = await fetchOne(pincodeMatch[1] + ', India');
            }
        }

        if (result && result !== 'RATE_LIMIT') {
            GEO_CACHE.set(address, result);

            // Store in database for future use
            if (orderId) {
                try {
                    await supabase.from('orders').update({
                        dest_lat: result[0],
                        dest_lng: result[1]
                    }).eq('id', orderId);
                } catch (dbErr) { }
            }
            return result;
        }

        return null;
    };

    // Helper to send messages safely (Phase 1: Handshake)
    const sendToWeb = useCallback((type, data) => {
        if (webViewRef.current && mapReady) {
            webViewRef.current.postMessage(JSON.stringify({ type, data }));
        }
    }, [mapReady]);

    // Data Hydration
    useEffect(() => {
        const init = async () => {
            setError(null);

            // Check DB for pre-resolved coordinates first
            try {
                if (orderId) {
                    const { data: order } = await supabase
                        .from('orders')
                        .select('dest_lat, dest_lng, address_id')
                        .eq('id', orderId)
                        .maybeSingle();

                    if (order?.dest_lat && order?.dest_lng) {
                        console.log('[Geocode] Found pre-resolved coordinates in DB:', [order.dest_lat, order.dest_lng]);
                        setDestCoords([order.dest_lat, order.dest_lng]);

                        // Still fetch shop coords
                        try {
                            const { data: settings } = await supabase
                                .from('site_settings')
                                .select('latitude, longitude')
                                .eq('key', 'main_shop')
                                .maybeSingle();
                            if (settings?.latitude && settings?.longitude) {
                                setShopCoords([settings.latitude, settings.longitude]);
                            }
                        } catch (e) { }
                        return;
                    }

                    // Build a COMPLETE address by fetching city + pincode from the addresses table
                    if (order?.address_id) {
                        try {
                            const { data: addr } = await supabase
                                .from('addresses')
                                .select('full_address, city, state, pincode, landmark')
                                .eq('id', order.address_id)
                                .maybeSingle();

                            if (addr) {
                                // Build the most geocode-friendly string possible
                                const parts = [
                                    addr.full_address,
                                    addr.landmark,
                                    addr.city,
                                    addr.state,
                                    addr.pincode
                                ].filter(Boolean);

                                const fullAddr = parts.join(', ');
                                console.log('[Geocode] Built complete address from DB:', fullAddr);

                                // Use this enriched address instead of just full_address
                                const coords = await geocodeWithFallbacks(fullAddr, orderId);
                                if (coords) {
                                    setDestCoords(coords);
                                    // Fetch shop coords too
                                    try {
                                        const { data: settings } = await supabase
                                            .from('site_settings')
                                            .select('latitude, longitude')
                                            .eq('key', 'main_shop')
                                            .maybeSingle();
                                        if (settings?.latitude && settings?.longitude) {
                                            setShopCoords([settings.latitude, settings.longitude]);
                                        }
                                    } catch (e) { }
                                    return;
                                }
                            }
                        } catch (e) {
                            console.error('[Geocode] Address fetch error:', e);
                        }
                    }
                }
            } catch (e) { }

            // 1. Shop Location
            try {
                const { data: settings } = await supabase
                    .from('site_settings')
                    .select('latitude, longitude')
                    .eq('key', 'main_shop')
                    .maybeSingle();
                if (settings?.latitude && settings?.longitude) {
                    setShopCoords([settings.latitude, settings.longitude]);
                }
            } catch (e) { }

            // 2. Destination — geocode customerAddress prop as fallback
            if (customerAddress) {
                const coords = await geocodeWithFallbacks(customerAddress, orderId);
                if (coords) {
                    setDestCoords(coords);
                } else {
                    setError('Unable to locate destination. Try adding pincode and city to the address.');
                }
            }
        };
        init();
    }, [customerAddress, orderId]);

    // Sync state to WebView when ready
    useEffect(() => {
        if (mapReady) {
            // STEP 1: Shop is no longer used as route source in tracking screen
            // but we keep the marker for context if desired (optional)
            // User requested: "Shop should NEVER be used in tracking screen"
            // So we send null or just don't send setShop
            if (destCoords) sendToWeb('setDestination', destCoords);
            if (driverCoords) sendToWeb('setDriver', driverCoords);
        }
    }, [mapReady, destCoords, driverCoords]);

    // STEP 3: CUSTOMER + ADMIN MAP SUBSCRIBE TO LIVE UPDATES
    useEffect(() => {
        if (!orderId) return;

        const syncDriver = async () => {
            try {
                // Initial Fetch from order_live_location
                const { data } = await supabase
                    .from('order_live_location')
                    .select('lat, lng')
                    .eq('order_id', orderId)
                    .maybeSingle();

                if (data && data.lat) {
                    setDriverCoords([data.lat, data.lng]);
                }

                // Subscribe to Realtime
                const channel = supabase.channel(`driver_tracking_${orderId}`)
                    .on('postgres_changes', {
                        event: '*',
                        schema: 'public',
                        table: 'order_live_location',
                        filter: `order_id=eq.${orderId}`
                    }, (payload) => {
                        if (payload.new && payload.new.lat) {
                            setDriverCoords([payload.new.lat, payload.new.lng]);
                        }
                    })
                    .subscribe();

                return channel;
            } catch (e) {
                console.error('Tracking sync error:', e);
            }
        };

        let activeChannel = null;
        syncDriver().then(ch => activeChannel = ch);

        return () => {
            if (activeChannel) supabase.removeChannel(activeChannel);
        };
    }, [orderId]);

    // PHASE 1, 3, 4, 5, 6, 7: WebView Internal Logic
    const staticHtml = useMemo(() => `
        <!DOCTYPE html>
        <html>
        <head>
            <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
            <link rel="stylesheet" href="https://unpkg.com/leaflet@1.7.1/dist/leaflet.css" />
            <script src="https://unpkg.com/leaflet@1.7.1/dist/leaflet.js"></script>
            <style>
                body { margin: 0; padding: 0; font-family: -apple-system, sans-serif; overflow: hidden; background: #f1f5f9; }
                #map { height: 100vh; width: 100vw; background: #f1f5f9; }
                .emoji-marker { 
                    font-size: 30px; 
                    text-align: center; 
                    line-height: 1; 
                    filter: drop-shadow(0 2px 4px rgba(0,0,0,0.2));
                    transition: all 0.8s linear;
                }
                /* Smoothly animate marker movement */
                .leaflet-marker-icon { transition: transform 0.8s linear; }
                #recenterBtn {
                    position: absolute; bottom: 20px; right: 20px; z-index: 1000;
                    background: white; border: none; padding: 12px; border-radius: 50%;
                    box-shadow: 0 4px 12px rgba(0,0,0,0.15); cursor: pointer;
                    display: flex; align-items: center; justify-content: center;
                }
                #recenterBtn:active { transform: scale(0.95); background: #f8fafc; }
            </style>
        </head>
        <body>
            <div id="map"></div>
            <button id="recenterBtn" onclick="recenter()">🎯</button>
            <script>
                // PHASE 1: Internal State
                window.mapState = {
                    destination: null,
                    driver: null,
                    lastRouteCoords: null, // For throttling
                    routeLayer: null,
                    markers: {},
                    userInteracted: false
                };

                // Initialize Map
                var map = L.map('map', { zoomControl: false, tap: false }).setView([12.7904, 78.7166], 15);
                L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);

                // Custom Icons
                var shopIcon = L.divIcon({ html: '<div class="emoji-marker">🏪</div>', className: '', iconSize: [40, 40], iconAnchor: [20, 20] });
                var destIcon = L.divIcon({ html: '<div class="emoji-marker">📍</div>', className: '', iconSize: [40, 40], iconAnchor: [20, 40] });
                var bikeIcon = L.divIcon({ html: '<div class="emoji-marker">🛵</div>', className: '', iconSize: [45, 45], iconAnchor: [22, 22] });

                map.on('dragstart zoomstart touchstart', function() { window.mapState.userInteracted = true; });

                function recenter() {
                    window.mapState.userInteracted = false;
                    fitAll();
                }

                function fitAll() {
                    if (window.mapState.userInteracted) return;
                    var pts = [];
                    if (window.mapState.markers.dest) pts.push(window.mapState.markers.dest.getLatLng());
                    if (window.mapState.markers.driver) pts.push(window.mapState.markers.driver.getLatLng());
                    
                    if (pts.length >= 2) {
                        // STEP 8: AUTO ZOOM TO FIT BOTH POINTS
                        map.fitBounds(L.latLngBounds(pts), { padding: [100, 50], animate: true });
                    } else if (pts.length === 1) {
                        // STEP 7: Center on delivery boy if available
                        map.setView(pts[0], 15, { animate: true });
                    }
                }

                // STEP 4: DYNAMIC ROUTE RE-CALCULATION
                async function drawRoute() {
                    var s = window.mapState;
                    // STEP 1: REMOVE SHOP AS SOURCE
                    var start = s.driver; 
                    var end = s.destination;
                    
                    if (!start || !end) return;

                    // STEP 9: PREVENT EXCESSIVE ROUTE CALLS (Throttle < 20m)
                    if (s.lastRouteCoords) {
                        var dist = map.distance(start, s.lastRouteCoords);
                        if (dist < 20) return; 
                    }
                    s.lastRouteCoords = start;

                    try {
                        var url = 'https://router.project-osrm.org/route/v1/driving/' + start[1] + ',' + start[0] + ';' + end[1] + ',' + end[0] + '?overview=full&geometries=geojson';
                        var res = await fetch(url);
                        var data = await res.json();
                        
                        if (data.routes && data.routes.length > 0) {
                            var route = data.routes[0];
                            var coords = route.geometry.coordinates.map(c => [c[1], c[0]]);
                            
                            if (s.routeLayer) map.removeLayer(s.routeLayer);
                            s.routeLayer = L.polyline(coords, { color: '#2563EB', weight: 6, opacity: 0.9, lineJoin: 'round' }).addTo(map);

                            // STEP 6: ETA AUTO REDUCTION
                            var distText = (route.distance / 1000).toFixed(1) + ' km';
                            var durText = Math.ceil(route.duration / 60) + ' mins';
                            window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'ROUTE_INFO', distance: distText, eta: durText }));
                            
                            fitAll();
                        }
                    } catch(e) {}
                }

                function handleMessage(payload) {
                    var type = payload.type;
                    var data = payload.data;
                    var s = window.mapState;

                    if (type === 'setDestination') {
                        s.destination = data;
                        if (!s.markers.dest) s.markers.dest = L.marker(data, { icon: destIcon, zIndexOffset: 200 }).addTo(map);
                        else s.markers.dest.setLatLng(data);
                        drawRoute();
                    } else if (type === 'setDriver') {
                        s.driver = data;
                        // STEP 5: SMOOTH SCOOTER MOVEMENT
                        if (!s.markers.driver) {
                            s.markers.driver = L.marker(data, { icon: bikeIcon, zIndexOffset: 300 }).addTo(map);
                        } else {
                            // Leaflet setLatLng is fast, we rely on the 3s update frequency for smoothness
                            s.markers.driver.setLatLng(data);
                        }
                        drawRoute();
                    }
                }

                // PHASE 1: Protocol Support
                var handler = function(e) { try { handleMessage(JSON.parse(e.data)); } catch(err) {} };
                document.addEventListener("message", handler);
                window.addEventListener("message", handler);

                // Handshake
                window.ReactNativeWebView.postMessage(JSON.stringify({ type: "MAP_READY" }));
            </script>
        </body>
        </html>
    `, []);

    return (
        <View
            style={styles.container}
            onStartShouldSetResponder={() => true}
            onMoveShouldSetResponder={() => true}
        >
            <WebView
                ref={webViewRef}
                originWhitelist={['*']}
                source={{ html: staticHtml }}
                style={styles.map}
                javaScriptEnabled={true}
                domStorageEnabled={true}
                nestedScrollEnabled={true}
                scrollEnabled={true}
                onMessage={(e) => {
                    try {
                        const msg = JSON.parse(e.nativeEvent.data);
                        if (msg.type === 'MAP_READY') setMapReady(true);
                        if (msg.type === 'ROUTE_INFO') setRouteInfo({ distance: msg.distance, eta: msg.eta });
                    } catch (err) { }
                }}
            />

            {/* PHASE 5: Live Metrics UI */}
            {routeInfo.eta ? (
                <View style={styles.overlay}>
                    <View style={styles.metrics}>
                        <Text style={styles.etaText}>{routeInfo.eta}</Text>
                        <Text style={styles.distText}>{routeInfo.distance}</Text>
                    </View>
                </View>
            ) : null}

            {/* PHASE 10: Error UI */}
            {error && (
                <View style={styles.errorBanner}>
                    <Text style={styles.errorText}>{error}</Text>
                </View>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f1f5f9', overflow: 'hidden', borderRadius: 16 },
    map: { flex: 1 },
    overlay: {
        position: 'absolute',
        top: 15,
        left: 15,
        right: 15,
        alignItems: 'center',
    },
    metrics: {
        backgroundColor: 'rgba(255,255,255,0.95)',
        paddingVertical: 10,
        paddingHorizontal: 20,
        borderRadius: 25,
        flexDirection: 'row',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 10,
        elevation: 5,
        borderWidth: 1,
        borderColor: '#e2e8f0',
    },
    etaText: { fontSize: 16, fontWeight: '800', color: '#2563eb' },
    distText: { fontSize: 13, color: '#64748b', marginLeft: 10, fontWeight: '600' },
    errorBanner: {
        position: 'absolute',
        bottom: 80,
        left: 15,
        right: 15,
        backgroundColor: '#fee2e2',
        padding: 10,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#ef4444',
    },
    errorText: { color: '#b91c1c', fontSize: 12, textAlign: 'center', fontWeight: 'bold' }
});

export default DeliveryMap;
