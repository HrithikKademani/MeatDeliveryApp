import React, { useState, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { supabase } from '../lib/supabase';
import SmoothAnimatedMarker from './SmoothAnimatedMarker';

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
const SHOP_LOCATION = [12.7904, 78.7166];
const DEFAULT_CENTER = [12.7904, 78.7166];

// UTILS
const isValidCoords = (c) => Array.isArray(c) && c.length === 2 && typeof c[0] === 'number' && typeof c[1] === 'number';

// Map interaction detector
function MapInteractionDetector({ onInteraction }) {
    useMapEvents({
        dragstart: () => onInteraction()
    });
    return null;
}

// Map auto-bounds component
function MapBoundsManager({ coords }) {
    const map = useMap();
    const prevCoordsRef = useRef("");

    useEffect(() => {
        const validCoords = coords.filter(isValidCoords);
        const coordsKey = JSON.stringify(validCoords);

        if (validCoords.length >= 2 && coordsKey !== prevCoordsRef.current) {
            const bounds = L.latLngBounds(validCoords);
            map.fitBounds(bounds, { padding: [70, 70], animate: true });
            prevCoordsRef.current = coordsKey;
        }
    }, [coords, map]);
    return null;
}

// Map updater for following driver
function MapUpdater({ followPos, userInteracted }) {
    const map = useMap();
    useEffect(() => {
        if (followPos && !userInteracted) {
            map.panTo(followPos, { animate: true, duration: 1 });
        }
    }, [followPos, userInteracted, map]);
    return null;
}

const DeliveryMap = ({
    orderId,
    customerAddress,
    isOutForDelivery
}) => {
    const [customerCoords, setCustomerCoords] = useState(null);
    const [shopCoords, setShopCoords] = useState(SHOP_LOCATION);
    const [currentPos, setCurrentPos] = useState(null);
    const [route, setRoute] = useState([]);
    const [userInteracted, setUserInteracted] = useState(false);
    const [etaMinutes, setEtaMinutes] = useState(null);
    const [distanceKm, setDistanceKm] = useState(null);

    // 1. Resolve Data (Non-blocking)
    useEffect(() => {
        const init = async () => {
            // Shop Settings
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

            // Geocode Customer
            if (customerAddress) {
                try {
                    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(customerAddress)}&limit=1&countrycodes=in`, {
                        headers: { 'User-Agent': 'MelhanUniversal-Web' }
                    });
                    const data = await res.json();
                    if (data && data.length > 0) {
                        setCustomerCoords([parseFloat(data[0].lat), parseFloat(data[0].lon)]);
                    }
                } catch (e) { }
            }
        };
        init();
    }, [customerAddress]);

    // 2. Subscribe to GPS
    useEffect(() => {
        if (!orderId) return;

        supabase.from('order_live_location')
            .select('lat, lng')
            .eq('order_id', orderId)
            .maybeSingle()
            .then(({ data }) => {
                if (data && data.lat) setCurrentPos([data.lat, data.lng]);
            });

        const channel = supabase.channel(`web_tracking_${orderId}`)
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'order_live_location',
                filter: `order_id=eq.${orderId}`
            }, (payload) => {
                if (payload.new && payload.new.lat) {
                    setCurrentPos([payload.new.lat, payload.new.lng]);
                }
            })
            .subscribe();

        return () => supabase.removeChannel(channel);
    }, [orderId, isOutForDelivery]);

    // 3. Routing
    useEffect(() => {
        const source = currentPos || shopCoords;
        const destination = customerCoords;
        if (!isValidCoords(source) || !isValidCoords(destination)) return;

        const updateRoute = async () => {
            try {
                const url = `https://router.project-osrm.org/route/v1/driving/${source[1]},${source[0]};${destination[1]},${destination[0]}?overview=full&geometries=geojson`;
                const response = await fetch(url);
                const data = await response.json();
                if (data.routes && data.routes.length > 0) {
                    const routeData = data.routes[0];
                    setRoute(routeData.geometry.coordinates.map(c => [c[1], c[0]]));
                    setDistanceKm((routeData.distance / 1000).toFixed(1));
                    setEtaMinutes(Math.ceil(routeData.duration / 60));
                }
            } catch (err) { }
        };
        updateRoute();
    }, [currentPos, shopCoords, customerCoords]);

    const mapCenter = currentPos || shopCoords || DEFAULT_CENTER;
    const followTarget = (!userInteracted && currentPos) ? currentPos : null;

    return (
        <div style={{ height: '100%', width: '100%', position: 'relative', overflow: 'hidden', background: '#f1f5f9' }}>
            {/* Premium Metrics Overlay */}
            {etaMinutes !== null && (
                <div style={{
                    position: 'absolute', top: '20px', left: '20px', zIndex: 1000,
                    background: 'rgba(255,255,255,0.95)', padding: '12px 20px', borderRadius: '14px',
                    boxShadow: '0 4px 15px rgba(0,0,0,0.1)', border: '1px solid #e2e8f0',
                    display: 'flex', flexDirection: 'column', gap: '2px', pointerEvents: 'none'
                }}>
                    <span style={{ fontSize: '10px', color: '#64748b', fontWeight: 'bold' }}>ESTIMATED ARRIVAL</span>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
                        <span style={{ color: '#2563eb', fontSize: '20px', fontWeight: '800' }}>{etaMinutes} mins</span>
                        <span style={{ fontSize: '13px', color: '#94a3b8' }}>• {distanceKm} km</span>
                    </div>
                </div>
            )}

            {/* Re-center Button */}
            {userInteracted && (
                <button
                    onClick={() => setUserInteracted(false)}
                    style={{
                        position: 'absolute', bottom: '15px', right: '15px', zIndex: 1000,
                        background: '#2563eb', color: 'white', border: 'none',
                        padding: '10px 18px', borderRadius: '20px', cursor: 'pointer',
                        fontWeight: 'bold', boxShadow: '0 4px 12px rgba(37, 99, 235, 0.4)',
                        fontSize: '13px'
                    }}
                >
                    📍 Recenter
                </button>
            )}

            <MapContainer
                center={mapCenter}
                zoom={15}
                style={{ height: '100%', width: '100%' }}
                zoomControl={false}
            >
                <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />

                <MapBoundsManager coords={[shopCoords, customerCoords, currentPos]} />
                <MapInteractionDetector onInteraction={() => setUserInteracted(true)} />
                <MapUpdater followPos={followTarget} userInteracted={userInteracted} />

                {/* Markers */}
                {isValidCoords(shopCoords) && (
                    <Marker position={shopCoords} icon={shopIcon}>
                        <Popup>Store Location</Popup>
                    </Marker>
                )}

                {isValidCoords(customerCoords) && (
                    <Marker position={customerCoords} icon={customerIcon}>
                        <Popup>Customer Destination</Popup>
                    </Marker>
                )}

                {isValidCoords(currentPos) && (
                    <SmoothAnimatedMarker position={currentPos} icon={deliveryIcon}>
                        <Popup>Delivery Partner</Popup>
                    </SmoothAnimatedMarker>
                )}

                {route.length > 1 && (
                    <Polyline
                        positions={route}
                        color="#2563eb"
                        weight={6}
                        opacity={0.8}
                        lineJoin="round"
                    />
                )}
            </MapContainer>
        </div>
    );
};

export default DeliveryMap;
