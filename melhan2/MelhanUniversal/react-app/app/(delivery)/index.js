import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Linking, Platform } from 'react-native';
import { supabase } from '../../../src/lib/supabase';
import { useAuth } from '../../../src/context/AuthContext';
import DeliveryMap from '../../../src/components/DeliveryMap';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';

export default function DeliveryDashboard() {
    const { user } = useAuth();
    const [orders, setOrders] = useState([]);
    const [activeOrder, setActiveOrder] = useState(null);
    const [loading, setLoading] = useState(true);
    const [updating, setUpdating] = useState(false);
    const locationInterval = useRef(null);

    // 1. Fetch Assigned Orders
    const fetchOrders = useCallback(async () => {
        if (!user) return;
        try {
            const { data, error } = await supabase
                .from('orders')
                .select(`
                    *,
                    address:addresses (
                        full_address,
                        city,
                        pincode,
                        landmark
                    )
                `)
                .eq('delivery_boy_id', user.id)
                .neq('order_status', 'delivered') // Dashboard only shows non-delivered
                .order('created_at', { ascending: false });

            if (error) throw error;
            setOrders(data || []);

            // Check for active order
            const active = data?.find(o => o.order_status === 'out_for_delivery');
            if (active) {
                setActiveOrder(active);
                startTracking(active.id);
            }
        } catch (err) {
            console.error('Fetch orders error:', err);
        } finally {
            setLoading(false);
        }
    }, [user]);

    useEffect(() => {
        fetchOrders();
        return () => stopTracking();
    }, [fetchOrders]);

    // 2. Location Tracking Logic
    const startTracking = async (orderId) => {
        stopTracking(); // Clear existing

        const updateSupabase = async (lat, lng) => {
            console.log(`[Tracking] Updating location for ${orderId}:`, lat, lng);
            const { error } = await supabase
                .from('order_live_location')
                .upsert({
                    order_id: orderId,
                    lat: lat,
                    lng: lng,
                    updated_at: new Date().toISOString()
                }, { onConflict: 'order_id' });

            if (error) console.error('Supabase location update error:', error);
        };

        // Try Real GPS
        let { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted') {
            locationInterval.current = setInterval(async () => {
                try {
                    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
                    updateSupabase(pos.coords.latitude, pos.coords.longitude);
                } catch (e) {
                    // Fallback to mock within interval if real fails
                    const mockLat = 12.9569 + (Math.random() - 0.5) * 0.005;
                    const mockLng = 77.7011 + (Math.random() - 0.5) * 0.005;
                    updateSupabase(mockLat, mockLng);
                }
            }, 5000);
        } else {
            // Mock Location Fallback if permission denied
            locationInterval.current = setInterval(() => {
                const mockLat = 12.9569 + (Math.random() - 0.5) * 0.005;
                const mockLng = 77.7011 + (Math.random() - 0.5) * 0.005;
                updateSupabase(mockLat, mockLng);
            }, 5000);
        }
    };

    const stopTracking = () => {
        if (locationInterval.current) {
            clearInterval(locationInterval.current);
            locationInterval.current = null;
        }
    };

    // 3. Status Transitions
    const handleStatusChange = async (order, nextStatus) => {
        setUpdating(true);
        try {
            const { error } = await supabase
                .from('orders')
                .update({ order_status: nextStatus })
                .eq('id', order.id);

            if (error) throw error;

            if (nextStatus === 'out_for_delivery') {
                setActiveOrder(order);
                startTracking(order.id);
                Alert.alert("Success", "Delivery started. Location tracking active.");
            } else if (nextStatus === 'delivered') {
                setActiveOrder(null);
                stopTracking();
                Alert.alert("Success", "Order marked as delivered!");
            }

            fetchOrders();
        } catch (err) {
            Alert.alert("Error", "Failed to update order status");
            console.error(err);
        } finally {
            setUpdating(false);
        }
    };

    const handleCall = (phone) => {
        if (phone) Linking.openURL(`tel:${phone}`);
    };

    if (loading) return (
        <View style={styles.centered}><ActivityIndicator size="large" color="#22c55e" /></View>
    );

    return (
        <ScrollView style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <Text style={styles.headerTitle}>🚚 Delivery Partner Dashboard</Text>
                <Text style={styles.headerSubtitle}>Manage your deliveries efficiently</Text>
            </View>

            {/* Active Delivery Card */}
            {activeOrder && (
                <View style={styles.activeCard}>
                    <View style={styles.activeHeader}>
                        <View style={styles.statusBadgeActive}>
                            <View style={styles.liveDot} />
                            <Text style={styles.statusTextActive}>ACTIVE DELIVERY</Text>
                        </View>
                        <Text style={styles.activeOrderNum}>Order #{activeOrder.order_number}</Text>
                    </View>

                    <Text style={styles.activeAddress}>📍 {activeOrder.address?.full_address}</Text>

                    <View style={styles.mapContainer}>
                        <DeliveryMap
                            orderId={activeOrder.id}
                            customerAddress={activeOrder.address?.full_address}
                            isOutForDelivery={true}
                        />
                    </View>

                    <View style={styles.activeActions}>
                        <TouchableOpacity
                            style={styles.closeBtn}
                            onPress={() => setActiveOrder(null)}
                        >
                            <Text style={styles.closeBtnText}>Close View</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={styles.deliveredBtnLarge}
                            onPress={() => handleStatusChange(activeOrder, 'delivered')}
                            disabled={updating}
                        >
                            <Text style={styles.deliveredBtnText}>✅ Mark Delivered</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            )}

            {/* Assigned Orders List */}
            <View style={styles.listSection}>
                <Text style={styles.sectionTitle}>Assigned Orders</Text>
                {orders.length === 0 ? (
                    <View style={styles.emptyState}>
                        <Ionicons name="bicycle-outline" size={48} color="#cbd5e1" />
                        <Text style={styles.emptyText}>No active orders assigned.</Text>
                        <Text style={styles.emptySubText}>Waiting for new tasks...</Text>
                    </View>
                ) : (
                    orders.map(order => (
                        <View key={order.id} style={styles.orderCard}>
                            <View style={styles.cardHeader}>
                                <Text style={styles.cardOrderNum}>#{order.order_number}</Text>
                                <Text style={styles.cardTime}>
                                    {new Date(order.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </Text>
                            </View>

                            <Text style={styles.customerName}>{order.customer_name}</Text>
                            <Text style={styles.cardAddress} numberOfLines={2}>📍 {order.address?.full_address || 'Address not found'}</Text>

                            <View style={styles.cardFooter}>
                                <Text style={styles.amount}>₹{order.final_amount}</Text>

                                <View style={styles.cardBtns}>
                                    <TouchableOpacity
                                        style={styles.callBtn}
                                        onPress={() => handleCall(order.customer_phone)}
                                    >
                                        <Ionicons name="call" size={18} color="#64748b" />
                                    </TouchableOpacity>

                                    {order.order_status === 'delivered' ? (
                                        <View style={styles.deliveredLabel}>
                                            <Ionicons name="checkmark-done" size={14} color="#94a3b8" />
                                            <Text style={styles.deliveredLabelText}>Delivered</Text>
                                        </View>
                                    ) : order.order_status === 'out_for_delivery' ? (
                                        <TouchableOpacity
                                            style={[styles.deliveredBtn, updating && styles.btnDisabled]}
                                            onPress={() => handleStatusChange(order, 'delivered')}
                                            disabled={updating}
                                        >
                                            <Text style={styles.startBtnText}>Finish Delivery</Text>
                                        </TouchableOpacity>
                                    ) : (
                                        <TouchableOpacity
                                            style={[
                                                styles.startBtn,
                                                activeOrder && activeOrder.id !== order.id && styles.btnDisabled
                                            ]}
                                            onPress={() => handleStatusChange(order, 'out_for_delivery')}
                                            disabled={updating || (!!activeOrder && activeOrder.id !== order.id)}
                                        >
                                            <Text style={styles.startBtnText}>
                                                {activeOrder?.id === order.id ? 'In Tracking' : 'Start Delivery'}
                                            </Text>
                                        </TouchableOpacity>
                                    )}
                                </View>
                            </View>
                        </View>
                    ))
                )}
            </View>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f8fafc' },
    centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    header: { padding: 24, backgroundColor: 'white', borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
    headerTitle: { fontSize: 24, fontWeight: '800', color: '#0f172a' },
    headerSubtitle: { fontSize: 14, color: '#64748b', marginTop: 4 },

    activeCard: { margin: 16, backgroundColor: 'white', borderRadius: 20, padding: 20, elevation: 4, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 10 },
    activeHeader: { marginBottom: 16 },
    statusBadgeActive: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#ecfdf5', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, alignSelf: 'flex-start', marginBottom: 8 },
    liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#22c55e', marginRight: 6 },
    statusTextActive: { fontSize: 10, fontWeight: 'bold', color: '#059669' },
    activeOrderNum: { fontSize: 22, fontWeight: 'bold', color: '#1e293b' },
    activeAddress: { fontSize: 14, color: '#64748b', marginBottom: 16 },
    mapContainer: { height: 350, borderRadius: 16, overflow: 'hidden', backgroundColor: '#f1f5f9', marginBottom: 16 },
    activeActions: { flexDirection: 'row', gap: 12 },
    closeBtn: { flex: 1, height: 48, justifyContent: 'center', alignItems: 'center', borderRadius: 12, backgroundColor: '#f1f5f9' },
    closeBtnText: { fontWeight: 'bold', color: '#64748b' },
    deliveredBtnLarge: { flex: 2, height: 48, justifyContent: 'center', alignItems: 'center', borderRadius: 12, backgroundColor: '#22c55e' },
    deliveredBtnText: { fontWeight: 'bold', color: 'white' },

    listSection: { padding: 16 },
    sectionTitle: { fontSize: 18, fontWeight: 'bold', color: '#1e293b', marginBottom: 16 },
    orderCard: { backgroundColor: 'white', borderRadius: 16, padding: 16, marginBottom: 12, borderWeight: 1, borderColor: '#f1f5f9' },
    cardHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
    cardOrderNum: { fontWeight: 'bold', color: '#334155' },
    cardTime: { fontSize: 12, color: '#94a3b8' },
    customerName: { fontSize: 16, fontWeight: '700', color: '#1e293b', marginBottom: 4 },
    cardAddress: { fontSize: 13, color: '#64748b', marginBottom: 16 },
    cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    amount: { fontSize: 16, fontWeight: 'bold', color: '#0f172a' },
    cardBtns: { flexDirection: 'row', gap: 8, alignItems: 'center' },
    callBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#f1f5f9', justifyContent: 'center', alignItems: 'center' },
    startBtn: { backgroundColor: '#3b82f6', paddingHorizontal: 16, height: 40, borderRadius: 20, justifyContent: 'center' },
    deliveredBtn: { backgroundColor: '#22c55e', paddingHorizontal: 16, height: 40, borderRadius: 20, justifyContent: 'center' },
    btnDisabled: { backgroundColor: '#cbd5e1' },
    startBtnText: { color: 'white', fontWeight: 'bold', fontSize: 14 },
    deliveredLabel: { backgroundColor: '#f1f5f9', paddingHorizontal: 12, height: 32, borderRadius: 16, justifyContent: 'center' },
    deliveredLabelText: { color: '#94a3b8', fontSize: 12, fontWeight: 'bold' },

    emptyState: { padding: 40, alignItems: 'center', justifyContent: 'center' },
    emptyText: { fontSize: 16, fontWeight: 'bold', color: '#475569', marginTop: 12 },
    emptySubText: { fontSize: 13, color: '#94a3b8', marginTop: 4 }
});
