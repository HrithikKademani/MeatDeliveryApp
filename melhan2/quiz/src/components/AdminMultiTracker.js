import React, { useState, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { supabase } from '../lib/supabaseClient';
import { SmoothAnimatedMarker } from './DeliveryMap'; // Import reused marker
import { deliveryIcon } from './DeliveryMap';

const shopIcon = new L.Icon({
    iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
});

function MapBoundsUpdater({ riders }) {
    const map = useMap();
    useEffect(() => {
        if (Object.keys(riders).length > 0) {
            const bounds = Object.values(riders).map(r => r.location);
            if (bounds.length > 0) {
                map.fitBounds(bounds, { padding: [50, 50] });
            }
        }
    }, [riders, map]);
    return null;
}

const AdminMultiTracker = ({ apiBaseUrl = 'http://localhost:5000/api' }) => {
    const [activeRiders, setActiveRiders] = useState({}); // { orderId: { location, info } }
    const [orders, setOrders] = useState([]);
    const shopCoords = [12.9569, 77.7011]; // Default shop location

    useEffect(() => {
        let isMounted = true;
        const channels = [];

        const fetchActiveOrders = async () => {
            try {
                const token = localStorage.getItem('token');
                const response = await fetch(`${apiBaseUrl}/admin/orders?status=out_for_delivery`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                const data = await response.json();
                if (isMounted && data.orders) {
                    setOrders(data.orders);

                    // Initialize riders from orders if they have location data (optional, but good for initial state)
                    // For now, we wait for realtime updates or could fetch 'order_live_location' snapshot
                }
            } catch (err) {
                console.error("Failed to fetch active orders", err);
            }
        };

        fetchActiveOrders();

        // Real-time Subscription for ALL live locations
        const channel = supabase.channel('admin_global_tracker')
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'order_live_location'
            }, (payload) => {
                const { order_id, lat, lng } = payload.new;

                // We need to associate this location with an order number/driver name
                // If we have the order in our 'orders' list, we can match it.
                // Or we update state dynamically.

                setActiveRiders(prev => {
                    const existing = prev[order_id] || {};
                    // Find order details if available
                    // Accessing 'orders' state inside callback might be stale, but React 18+ auto-batching or functional update helps
                    // Ideally we should have a lookup. For now, let's just update the location.

                    // Note: We need metadata (Order #, Driver Name) to display nicely.
                    // If it's a new rider not in 'activeRiders', we might want to try to find it in 'orders'.

                    /* Helper to find order info from the orders list (which we fetched)
                       We can't easily access 'orders' state here if it's not in dependency, 
                       so we might assume 'orders' doesn't change too often or we just show "Order {order_id}"
                    */

                    return {
                        ...prev,
                        [order_id]: {
                            ...existing,
                            location: [lat, lng],
                            orderNumber: existing.orderNumber || order_id.substring(0, 8), // Fallback
                            driverName: existing.driverName || 'Driver',
                            status: 'Moving',
                            accuracy: payload.new.accuracy || 10
                        }
                    };
                });
            })
            .subscribe();

        return () => {
            isMounted = false;
            supabase.removeChannel(channel);
        };
    }, [apiBaseUrl]);

    // Effect to sync orders list with activeRiders metadata
    useEffect(() => {
        if (orders.length > 0) {
            setActiveRiders(prev => {
                const next = { ...prev };
                orders.forEach(o => {
                    if (next[o.id]) {
                        next[o.id].orderNumber = o.order_number;
                        next[o.id].driverName = o.delivery_boy_name || 'Assigned Driver';
                    } else {
                        // Initialize if we have an order but no location yet? 
                        // No, wait for location update. 
                        // OR fetch initial locations.
                    }
                });
                return next;
            });
        }
    }, [orders]);

    return (
        <div style={{
            display: 'flex',
            height: '650px',
            width: '100%',
            borderRadius: '16px',
            overflow: 'hidden',
            boxShadow: '0 20px 50px rgba(0,0,0,0.15)',
            border: '1px solid #e2e8f0',
            fontFamily: '"Inter", sans-serif'
        }}>
            {/* Sidebar for Active Riders */}
            <div style={{
                width: '320px',
                background: 'white',
                borderRight: '1px solid #e2e8f0',
                display: 'flex',
                flexDirection: 'column'
            }}>
                <div style={{ padding: '20px', borderBottom: '1px solid #edf2f7', background: '#f7fafc' }}>
                    <h3 style={{ margin: 0, fontSize: '18px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ color: '#3182ce' }}>🛵</span> Active Riders ({Object.keys(activeRiders).length})
                    </h3>
                </div>
                <div style={{ flex: 1, overflowY: 'auto', padding: '10px' }}>
                    {Object.keys(activeRiders).length === 0 ? (
                        <div style={{ padding: '40px 20px', textAlign: 'center', color: '#a0aec0', fontSize: '14px' }}>
                            No active deliveries at the moment.
                        </div>
                    ) : (
                        Object.entries(activeRiders).map(([id, rider]) => (
                            <div key={id} style={{
                                padding: '15px',
                                marginBottom: '10px',
                                borderRadius: '12px',
                                background: '#fff',
                                border: '1px solid #edf2f7',
                                transition: 'all 0.2s',
                                cursor: 'pointer'
                            }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
                                    <span style={{ fontWeight: 'bold', fontSize: '14px' }}>#{rider.orderNumber}</span>
                                    <span style={{ fontSize: '10px', padding: '2px 6px', borderRadius: '10px', background: '#ebf8ff', color: '#3182ce', textTransform: 'uppercase' }}>
                                        {rider.status}
                                    </span>
                                </div>
                                <div style={{ fontSize: '13px', color: '#4a5568', marginBottom: '8px' }}>👤 {rider.driverName}</div>
                                {rider.accuracy && (
                                    <div style={{ fontSize: '11px', color: '#718096' }}>
                                        <span style={{ color: rider.accuracy < 30 ? '#48bb78' : '#ecc94b' }}>●</span> Signal: {rider.accuracy.toFixed(0)}m
                                    </div>
                                )}
                            </div>
                        ))
                    )}
                </div>
            </div>

            {/* Map Area */}
            <div style={{ flex: 1, position: 'relative' }}>
                <MapContainer center={shopCoords} zoom={13} style={{ height: '100%', width: '100%' }} zoomControl={false}>
                    <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                    <Marker position={shopCoords} icon={shopIcon}>
                        <Popup>Main Shop</Popup>
                    </Marker>

                    {Object.entries(activeRiders).map(([orderId, rider]) => (
                        <SmoothAnimatedMarker key={orderId} position={rider.location} icon={deliveryIcon}>
                            <Popup>
                                <div style={{ padding: '5px' }}>
                                    <div style={{ fontWeight: 'bold', fontSize: '14px', marginBottom: '5px' }}>Order #{rider.orderNumber}</div>
                                    <div style={{ fontSize: '12px', color: '#4a5568' }}>Driver: {rider.driverName}</div>
                                    <div style={{ fontSize: '12px', color: '#4a5568' }}>Status: <span style={{ color: '#3182ce', fontWeight: 'bold' }}>{rider.status}</span></div>
                                </div>
                            </Popup>
                        </SmoothAnimatedMarker>
                    ))}
                    <MapBoundsUpdater riders={activeRiders} />
                </MapContainer>
            </div>
        </div>
    );
};

export default AdminMultiTracker;
