import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabaseClient';
import DeliveryMap from './DeliveryMap';

const DeliveryDashboard = () => {
    const [orders, setOrders] = useState([]);
    const [activeOrder, setActiveOrder] = useState(null);
    const [statusMessage, setStatusMessage] = useState('');
    const locationIntervalRef = useRef(null);

    // API Config
    const API_BASE = 'http://localhost:5000/api';

    useEffect(() => {
        fetchOrders();
    }, []);

    const fetchOrders = async () => {
        try {
            const token = localStorage.getItem('token');
            const response = await fetch(`${API_BASE}/delivery/orders`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            const data = await response.json();
            if (data.orders) {
                setOrders(data.orders);
            }
        } catch (err) {
            console.error("Failed to fetch orders", err);
        }
    };

    const startDelivery = async (order) => {
        setActiveOrder(order);
        setStatusMessage(`Out for delivery: Order #${order.order_number}`);

        try {
            const token = localStorage.getItem('token');
            await fetch(`${API_BASE}/delivery/orders/${order.id}/status`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({ status: 'out_for_delivery' })
            });
            fetchOrders();

            // PHASE 1: Start GPS location tracking
            startLocationTracking(order.id);
        } catch (e) {
            console.error("Failed to update status", e);
            setStatusMessage("Error updating status.");
        }
    };

    const startLocationTracking = (orderId) => {
        console.log('[DeliveryDashboard] Starting GPS location tracking for order:', orderId);

        // Get current user ID from localStorage
        const userStr = localStorage.getItem('user');
        const user = userStr ? JSON.parse(userStr) : null;
        const driverId = user?.id;

        if (!driverId) {
            console.error('[DeliveryDashboard] No driver ID found');
            return;
        }

        // Function to update location in Supabase
        const updateLocation = async (lat, lng) => {
            try {
                console.log('[DeliveryDashboard] Sending location:', { orderId, lat, lng });

                const { data, error } = await supabase
                    .from('order_live_location')
                    .upsert({
                        order_id: orderId,
                        lat: lat,
                        lng: lng,
                        updated_at: new Date().toISOString()
                    }, {
                        onConflict: 'order_id'
                    });

                if (error) {
                    console.error('[DeliveryDashboard] Supabase upsert error:', error);
                } else {
                    console.log('[DeliveryDashboard] Supabase upsert successful');
                }
            } catch (err) {
                console.error('[DeliveryDashboard] Error updating location:', err);
            }
        };

        // Try to get real GPS location
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    const { latitude, longitude } = position.coords;
                    console.log('[DeliveryDashboard] Using real GPS:', { latitude, longitude });

                    // Send initial location
                    updateLocation(latitude, longitude);

                    // Set up interval to send location every 2 seconds
                    locationIntervalRef.current = setInterval(() => {
                        navigator.geolocation.getCurrentPosition(
                            (pos) => {
                                updateLocation(pos.coords.latitude, pos.coords.longitude);
                            },
                            (error) => {
                                console.warn('[DeliveryDashboard] GPS error, using mock location:', error);
                                // Fallback to mock location if GPS fails
                                updateLocation(12.9569, 77.7011);
                            }
                        );
                    }, 2000);
                },
                (error) => {
                    console.warn('[DeliveryDashboard] GPS permission denied or unavailable, using mock location:', error);
                    // Use mock location (Marathahalli, Bengaluru)
                    const mockLat = 12.9569;
                    const mockLng = 77.7011;

                    updateLocation(mockLat, mockLng);

                    // Set up interval with mock location
                    locationIntervalRef.current = setInterval(() => {
                        // Simulate slight movement for testing
                        const randomOffset = () => (Math.random() - 0.5) * 0.001;
                        updateLocation(mockLat + randomOffset(), mockLng + randomOffset());
                    }, 2000);
                }
            );
        } else {
            console.warn('[DeliveryDashboard] Geolocation not supported, using mock location');
            // Use mock location
            const mockLat = 12.9569;
            const mockLng = 77.7011;

            updateLocation(mockLat, mockLng);

            locationIntervalRef.current = setInterval(() => {
                const randomOffset = () => (Math.random() - 0.5) * 0.001;
                updateLocation(mockLat + randomOffset(), mockLng + randomOffset());
            }, 2000);
        }
    };

    const stopLocationTracking = () => {
        if (locationIntervalRef.current) {
            console.log('[DeliveryDashboard] Stopping GPS location tracking');
            clearInterval(locationIntervalRef.current);
            locationIntervalRef.current = null;
        }
    };

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            stopLocationTracking();
        };
    }, []);

    const markDelivered = async (order) => {
        try {
            const token = localStorage.getItem('token');
            await fetch(`${API_BASE}/delivery/orders/${order.id}/status`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({ status: 'delivered' })
            });
            // Stop location tracking
            stopLocationTracking();
            // Reset active session
            setActiveOrder(null);
            setStatusMessage('');
            fetchOrders();
        } catch (e) {
            console.error("Failed to mark delivered", e);
        }
    };

    const styles = {
        container: { padding: '20px', maxWidth: '1000px', margin: '0 auto', fontFamily: '"Inter", sans-serif' },
        header: { marginBottom: '30px', borderBottom: '2px solid #f0f0f0', paddingBottom: '15px' },
        h1: { fontSize: '28px', color: '#1a202c', fontWeight: '700' },
        activeCard: {
            background: 'linear-gradient(135deg, #ffffff 0%, #f7fafc 100%)',
            padding: '25px',
            borderRadius: '16px',
            boxShadow: '0 10px 25px rgba(0,0,0,0.05)',
            border: '1px solid #e2e8f0',
            marginBottom: '30px'
        },
        statGrid: { display: 'grid', gridTemplateColumns: '1fr', gap: '15px', marginBottom: '20px' },
        statBox: { background: 'white', padding: '15px', borderRadius: '12px', border: '1px solid #edf2f7', textAlign: 'center' },
        statLabel: { fontSize: '12px', color: '#718096', textTransform: 'uppercase', letterSpacing: '0.5px' },
        statValue: { fontSize: '18px', fontWeight: 'bold', color: '#2d3748' },
        controls: { display: 'flex', gap: '15px', alignItems: 'center', marginBottom: '20px', background: '#fff', padding: '10px', borderRadius: '10px', border: '1px solid #eee' },
        btnStop: { padding: '12px 24px', background: '#fc8181', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: '600', transition: 'all 0.2s' },
        btnSuccess: { padding: '12px 24px', background: '#48bb78', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: '600', transition: 'all 0.2s' },
        btnStart: { padding: '10px 20px', background: '#4299e1', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: '600' },
        orderGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '20px' },
        orderCard: { background: 'white', borderRadius: '12px', padding: '20px', boxShadow: '0 4px 6px rgba(0,0,0,0.02)', border: '1px solid #e2e8f0' }
    };

    return (
        <div style={styles.container}>
            <div style={styles.header}>
                <h1 style={styles.h1}>🚚 Delivery Partner Dashboard</h1>
                <p style={{ color: '#718096' }}>Manage your deliveries.</p>
            </div>

            {activeOrder && (
                <div style={styles.activeCard}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                        <div>
                            <span style={{ background: '#ebf8ff', color: '#3182ce', padding: '4px 12px', borderRadius: '20px', fontSize: '14px', fontWeight: '600' }}>Active Delivery</span>
                            <h2 style={{ fontSize: '24px', margin: '10px 0 5px' }}>Order #{activeOrder.order_number}</h2>
                            <p style={{ color: '#718096' }}>📍 {activeOrder.full_address}</p>
                        </div>
                    </div>

                    <div style={styles.statGrid}>
                        <div style={styles.statBox}>
                            <div style={styles.statLabel}>Status</div>
                            <div style={styles.statValue}>{statusMessage}</div>
                        </div>
                    </div>

                    {/* PHASE 2: Live Delivery Map */}
                    <div style={{ marginBottom: '20px', height: '400px' }}>
                        <DeliveryMap
                            orderId={activeOrder.id}
                            customerAddress={
                                `${activeOrder.address?.full_address || activeOrder.full_address || ''}, ${activeOrder.city || ''}, ${activeOrder.pincode || ''}`
                            }
                            mode="DRIVER"
                            shopId={activeOrder.shop_id}
                            legacyShopLat={activeOrder.shop_latitude}
                            legacyShopLng={activeOrder.shop_longitude}
                            isOutForDelivery={true}
                            apiBaseUrl={API_BASE}
                        />
                    </div>

                    <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                        <button onClick={() => setActiveOrder(null)} style={{ ...styles.btnStop, background: '#718096' }}>Close View</button>
                        <button onClick={() => markDelivered(activeOrder)} style={styles.btnSuccess}>✅ Mark Delivered</button>
                    </div>
                </div>
            )}

            <div className="orders-list">
                <h3 style={{ fontSize: '20px', marginBottom: '20px', color: '#2d3748' }}>Assigned Orders</h3>
                {orders.length === 0 ? (
                    <div style={{ padding: '40px', textAlign: 'center', background: '#f7fafc', borderRadius: '12px', color: '#718096' }}>
                        No active orders assigned. Waiting for new tasks...
                    </div>
                ) : (
                    <div style={styles.orderGrid}>
                        {orders.map(order => (
                            <div key={order.id} style={styles.orderCard}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                                    <span style={{ fontWeight: 'bold', color: '#2d3748' }}>#{order.order_number}</span>
                                    <span style={{ fontSize: '12px', background: '#edf2f7', padding: '2px 8px', borderRadius: '4px' }}>
                                        {new Date(order.placed_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                    </span>
                                </div>
                                <h4 style={{ margin: '0 0 5px', fontSize: '16px' }}>{order.customer_name}</h4>
                                <p style={{ color: '#718096', fontSize: '14px', margin: '0 0 15px', lineHeight: '1.4' }}>
                                    📍 {order.full_address || order.address?.full_address || 'Address not found'}
                                </p>

                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto' }}>
                                    <span style={{ fontWeight: 'bold' }}>₹{order.final_amount}</span>
                                    {order.order_status === 'delivered' ? (
                                        <button
                                            disabled
                                            style={{
                                                ...styles.btnSuccess,
                                                opacity: 0.7,
                                                cursor: 'not-allowed',
                                                padding: '10px 20px',
                                                fontSize: '14px'
                                            }}
                                        >
                                            Delivered
                                        </button>
                                    ) : (
                                        <button
                                            disabled={activeOrder && activeOrder.id === order.id}
                                            onClick={() => startDelivery(order)}
                                            style={{
                                                ...styles.btnStart,
                                                opacity: activeOrder ? 0.5 : 1,
                                                background: activeOrder && activeOrder.id === order.id ? '#cbd5e0' : '#4299e1'
                                            }}
                                        >
                                            {activeOrder && activeOrder.id === order.id ? 'In Progress' : 'Start Delivery'}
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default DeliveryDashboard;
