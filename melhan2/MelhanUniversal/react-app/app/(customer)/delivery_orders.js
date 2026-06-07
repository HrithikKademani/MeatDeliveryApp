import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Alert, ScrollView } from 'react-native';
import { useRouter } from 'expo-router'; // Add Import
import { useAuth } from '../../../src/context/AuthContext';
import { supabase } from '../../../src/lib/supabase';
import DeliveryMap from '../../../src/components/DeliveryMap';
import * as Location from 'expo-location';

export default function DeliveryOrders() {
    const { user } = useAuth();
    const router = useRouter(); // Required for redirect
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeOrder, setActiveOrder] = useState(null);
    const [statusMessage, setStatusMessage] = useState('');

    // STRICT RBAC: Delivery Boy Only
    useEffect(() => {
        if (user && user.role !== 'delivery_boy') {
            router.replace('/(customer)/home'); // Force Customer Home
        }
    }, [user]);

    // GPS Tracking Ref
    const locationSubscription = useRef(null);

    // 1. Fetch Orders
    const fetchOrders = useCallback(async () => {
        if (!user) return;
        setLoading(true);
        try {
            // Fetch orders assigned to this delivery boy
            // Filter: delivery_boy_id = user.id AND status != 'delivered' (or maybe show delivered in history tab? For now show active)
            // React JS code shows "Assigned Orders" and hides delivered ones unless in history?
            // "if order.order_status === 'delivered' ... disabled button"

            const { data, error } = await supabase
                .from('orders')
                .select('*')
                .eq('delivery_boy_id', user.id)
                .neq('order_status', 'cancelled') // Hide cancelled
                .order('placed_at', { ascending: false });

            if (error) throw error;

            // Need customer names/addresses?
            // Orders table has address_id. Need to join or fetch address details.
            // React JS: `order.full_address || order.address?.full_address`
            // Let's manually fetch address details for these orders.

            const ordersWithDetails = await Promise.all(data.map(async (order) => {
                // Fetch Address
                let addressTxt = 'Address not found';
                let city = '';
                let pincode = '';

                if (order.address_id) {
                    const { data: addr } = await supabase
                        .from('addresses')
                        .select('*')
                        .eq('id', order.address_id)
                        .maybeSingle();
                    if (addr) {
                        addressTxt = addr.full_address;
                        city = addr.city;
                        pincode = addr.pincode;
                    }
                }

                // Fetch Customer Name (if user_id present)
                let custName = 'Customer';
                if (order.user_id) {
                    const { data: prof } = await supabase.from('profiles').select('name').eq('id', order.user_id).maybeSingle();
                    if (prof) custName = prof.name;
                }

                return {
                    ...order,
                    full_address: addressTxt,
                    city,
                    pincode,
                    customer_name: custName
                };
            }));

            setOrders(ordersWithDetails);

            // Check if any order is locally "Active" (in progress) logic?
            // If we have an order with status 'out_for_delivery', maybe auto-resume?
            const inProgress = ordersWithDetails.find(o => o.order_status === 'out_for_delivery');
            if (inProgress && !activeOrder) {
                // Should we auto-resume tracking? 
                // For safety, let's just highlight it, but user might need to click "Resume" or it auto-starts.
                // React JS code didn't auto-start on load.
                // Let's set it as activeOrder to show the MAP, but maybe not start GPS loop until confirmed?
                // Actually, if it's out_for_delivery, we SHOULD be tracking.
                setActiveOrder(inProgress);
                setStatusMessage(`Out for delivery: Order #${inProgress.order_number}`);
                startLocationTracking(inProgress.id); // Auto-resume tracking
            }

        } catch (err) {
            console.error('Fetch orders error:', err);
        } finally {
            setLoading(false);
        }
    }, [user, activeOrder]); // activeOrder dependency might cause loops? No, fetchOrders is called manually mostly.

    useEffect(() => {
        fetchOrders();
    }, []); // Run once on mount

    // 2. Start Delivery
    const startDelivery = async (order) => {
        try {
            // Permission Check
            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert('Permission Denied', 'Allow location access to start delivery.');
                return;
            }

            // Update DB
            const { error } = await supabase
                .from('orders')
                .update({ order_status: 'out_for_delivery' })
                .eq('id', order.id);

            if (error) throw error;

            setActiveOrder(order);
            setStatusMessage(`Out for delivery: Order #${order.order_number}`);

            // Start Tracking
            startLocationTracking(order.id);
            fetchOrders(); // Refresh list

        } catch (err) {
            Alert.alert('Error', 'Failed to start delivery');
        }
    };

    // 3. Mark Delivered
    const markDelivered = async (order) => {
        try {
            const { error } = await supabase
                .from('orders')
                .update({ order_status: 'delivered', payment_status: 'paid' }) // Assume COD paid on delivery
                .eq('id', order.id);

            if (error) throw error;

            stopLocationTracking();
            setActiveOrder(null);
            setStatusMessage('');
            Alert.alert('Success', 'Order delivered successfully!');
            fetchOrders();

        } catch (err) {
            Alert.alert('Error', 'Failed to mark delivered');
        }
    };

    // 4. GPS Logic
    const startLocationTracking = async (orderId) => {
        console.log('Starting GPS for:', orderId);

        // Stop existing if any
        if (locationSubscription.current) {
            locationSubscription.current.remove();
        }

        try {
            // High accuracy watching
            locationSubscription.current = await Location.watchPositionAsync(
                {
                    accuracy: Location.Accuracy.High,
                    timeInterval: 2000, // 2 seconds
                    distanceInterval: 5, // 5 meters
                },
                async (location) => {
                    const { latitude, longitude, headings, accuracy } = location.coords;
                    // Update DB
                    const { error } = await supabase
                        .from('order_live_location')
                        .upsert({
                            order_id: orderId,
                            lat: latitude,
                            lng: longitude,
                            accuracy: accuracy,
                            updated_at: new Date()
                        }, { onConflict: 'order_id' });

                    if (error) console.error('GPS Update Error:', error);
                }
            );
        } catch (e) {
            console.error('GPS Error:', e);
        }
    };

    const stopLocationTracking = () => {
        if (locationSubscription.current) {
            locationSubscription.current.remove();
            locationSubscription.current = null;
        }
    };

    // Cleanup
    useEffect(() => {
        return () => stopLocationTracking();
    }, []);


    // RENDER
    const renderOrderCard = ({ item }) => (
        <View style={[styles.card, activeOrder?.id === item.id && styles.activeCardBorder]}>
            <View style={styles.cardHeader}>
                <Text style={styles.orderNumber}>#{item.order_number}</Text>
                <Text style={styles.time}>{new Date(item.placed_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
            </View>

            <Text style={styles.customerName}>{item.customer_name}</Text>
            <Text style={styles.address}>📍 {item.full_address}</Text>

            <View style={styles.footer}>
                <Text style={styles.amount}>₹{item.final_amount}</Text>

                {item.order_status === 'delivered' ? (
                    <View style={[styles.badge, { backgroundColor: '#dcfce7' }]}>
                        <Text style={{ color: '#166534', fontWeight: 'bold' }}>Delivered</Text>
                    </View>
                ) : (
                    <TouchableOpacity
                        style={[
                            styles.btn,
                            activeOrder && activeOrder.id !== item.id ? styles.btnDisabled : styles.btnPrimary,
                            activeOrder?.id === item.id ? styles.btnActive : {}
                        ]}
                        disabled={activeOrder && activeOrder.id !== item.id}
                        onPress={() => startDelivery(item)}
                    >
                        <Text style={styles.btnText}>
                            {activeOrder?.id === item.id ? 'In Progress' : 'Start Delivery'}
                        </Text>
                    </TouchableOpacity>
                )}
            </View>
        </View>
    );

    return (
        <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
            <View style={styles.header}>
                <Text style={styles.headerTitle}>🚚 Delivery Dashboard</Text>
            </View>

            {/* ACTIVE ORDER VIEW */}
            {activeOrder && (
                <View style={styles.activeView}>
                    <View style={styles.activeHeader}>
                        <View style={{ flex: 1 }}>
                            <View style={styles.tag}><Text style={styles.tagText}>Active Delivery</Text></View>
                            <Text style={styles.activeTitle}>Order #{activeOrder.order_number}</Text>
                            <Text style={styles.activeAddress}>{activeOrder.full_address}</Text>
                        </View>
                    </View>

                    {/* MAP */}
                    <DeliveryMap
                        orderId={activeOrder.id}
                        customerAddress={activeOrder.full_address + ', ' + activeOrder.city + ', ' + activeOrder.pincode}
                        isOutForDelivery={true}
                        mode="DRIVER"
                    />

                    <View style={styles.activeActions}>
                        <TouchableOpacity style={styles.btnClose} onPress={() => {
                            setActiveOrder(null);
                            // Does NOT stop tracking, just minimizes view. 
                            // Tracking continues in background (as long as component mounted).
                        }}>
                            <Text style={styles.btnCloseText}>Close View</Text>
                        </TouchableOpacity>

                        <TouchableOpacity style={styles.btnSuccess} onPress={() => markDelivered(activeOrder)}>
                            <Text style={styles.btnSuccessText}>✅ Mark Delivered</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            )}

            <Text style={styles.sectionTitle}>Assigned Orders</Text>
            {loading ? <ActivityIndicator size="large" color="#dc2626" /> : (
                <FlatList
                    data={orders}
                    keyExtractor={item => item.id}
                    renderItem={renderOrderCard}
                    scrollEnabled={false} // Parent ScrollView handles scrolling
                />
            )}
            {!loading && orders.length === 0 && (
                <Text style={styles.emptyText}>No Active Assignments</Text>
            )}

        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f8fafc', padding: 16 },
    header: { marginBottom: 20, paddingTop: 10 },
    headerTitle: { fontSize: 24, fontWeight: 'bold', color: '#0f172a' },

    // Cards
    card: { backgroundColor: 'white', padding: 16, borderRadius: 12, marginBottom: 16, elevation: 2 },
    activeCardBorder: { borderWidth: 2, borderColor: '#3b82f6' },
    cardHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
    orderNumber: { fontWeight: 'bold', fontSize: 16, color: '#0f172a' },
    time: { backgroundColor: '#f1f5f9', padding: 4, borderRadius: 4, fontSize: 12, color: '#64748b' },
    customerName: { fontSize: 16, fontWeight: '600', marginBottom: 4 },
    address: { color: '#64748b', marginBottom: 12 },
    footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    amount: { fontSize: 18, fontWeight: 'bold', color: '#dc2626' },

    btn: { paddingVertical: 10, paddingHorizontal: 20, borderRadius: 8, alignItems: 'center' },
    btnPrimary: { backgroundColor: '#3b82f6' },
    btnActive: { backgroundColor: '#cbd5e1' },
    btnDisabled: { backgroundColor: '#e2e8f0', opacity: 0.6 },
    btnText: { color: 'white', fontWeight: 'bold' },

    // Active View
    activeView: { backgroundColor: 'white', padding: 16, borderRadius: 16, marginBottom: 24, elevation: 4, borderLeftWidth: 4, borderLeftColor: '#3b82f6' },
    activeHeader: { flexDirection: 'row', justifyContent: 'space-between' },
    tag: { backgroundColor: '#ebf8ff', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, alignSelf: 'flex-start', marginBottom: 8 },
    tagText: { color: '#3182ce', fontWeight: 'bold', fontSize: 10 },
    activeTitle: { fontSize: 22, fontWeight: 'bold' },
    activeAddress: { color: '#64748b' },

    activeActions: { flexDirection: 'row', gap: 10, marginTop: 16, justifyContent: 'flex-end' },
    btnClose: { padding: 12, backgroundColor: '#94a3b8', borderRadius: 8 },
    btnCloseText: { color: 'white', fontWeight: 'bold' },
    btnSuccess: { padding: 12, backgroundColor: '#16a34a', borderRadius: 8 },
    btnSuccessText: { color: 'white', fontWeight: 'bold' },

    sectionTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 12, color: '#334155' },
    emptyText: { textAlign: 'center', color: '#94a3b8', fontStyle: 'italic', marginTop: 20 }
});

