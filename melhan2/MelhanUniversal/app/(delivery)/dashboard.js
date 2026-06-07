import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
    View,
    Text,
    StyleSheet,
    FlatList,
    TouchableOpacity,
    Alert,
    ActivityIndicator,
    SafeAreaView,
    Linking,
    Platform,
    RefreshControl,
    Modal,
    ScrollView
} from 'react-native';
import { supabase } from '../../src/lib/supabase';
import { useAuth } from '../../src/context/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import DeliveryMap from '../../src/components/DeliveryMap';
import * as Location from 'expo-location';

export default function DeliveryDashboard() {
    const { user } = useAuth();
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [activeOrderId, setActiveOrderId] = useState(null);
    const [updating, setUpdating] = useState(false);
    const [selectedOrder, setSelectedOrder] = useState(null);

    const locationSubscription = useRef(null);

    // Fetch orders assigned to this delivery boy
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
                .neq('order_status', 'delivered')
                .order('created_at', { ascending: false });

            if (error) throw error;
            setOrders(data || []);

            // Check if any order is already "out_for_delivery" to set as active
            const active = data?.find(o => o.order_status === 'out_for_delivery');
            if (active) {
                setActiveOrderId(active.id);
                startTracking(active.id);
            }
        } catch (err) {
            console.error('Fetch orders error:', err);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [user]);

    useEffect(() => {
        fetchOrders();
        return () => stopTracking();
    }, [fetchOrders]);

    const startTracking = async (orderId) => {
        // Stop any existing tracking
        stopTracking();

        try {
            let { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert('Permission Denied', 'Location permission is required for delivery tracking.');
                return;
            }

            // Start watching position
            locationSubscription.current = await Location.watchPositionAsync(
                {
                    accuracy: Location.Accuracy.High,
                    timeInterval: 3000,
                    distanceInterval: 5,
                },
                async (location) => {
                    const { latitude, longitude } = location.coords;

                    // Update order_live_location
                    const { error } = await supabase
                        .from('order_live_location')
                        .upsert({
                            order_id: orderId,
                            lat: latitude,
                            lng: longitude,
                            updated_at: new Date().toISOString()
                        }, { onConflict: 'order_id' });

                    if (error) console.error('Location update error:', error);
                }
            );
        } catch (err) {
            console.error('Start tracking error:', err);
        }
    };

    const stopTracking = () => {
        if (locationSubscription.current) {
            locationSubscription.current.remove();
            locationSubscription.current = null;
        }
    };

    const updateStatus = async (orderId, newStatus) => {
        setUpdating(true);
        try {
            const { error } = await supabase
                .from('orders')
                .update({ order_status: newStatus })
                .eq('id', orderId);

            if (error) throw error;

            if (newStatus === 'out_for_delivery') {
                setActiveOrderId(orderId);
                startTracking(orderId);
                Alert.alert('Delivery Started', 'Navigation tracking is now active.');
            } else if (newStatus === 'delivered') {
                setActiveOrderId(null);
                stopTracking();
                Alert.alert('Success', 'Order marked as delivered!');
            }

            fetchOrders();
        } catch (err) {
            Alert.alert('Error', 'Failed to update order status');
            console.error(err);
        } finally {
            setUpdating(false);
        }
    };

    const handleCall = (phone) => {
        if (phone) Linking.openURL(`tel:${phone}`);
    };

    const renderOrderItem = ({ item }) => {
        const status = item.order_status;
        return (
            <TouchableOpacity
                style={styles.orderCardMinimal}
                onPress={() => setSelectedOrder(item)}
            >
                <View style={styles.orderHeader}>
                    <View>
                        <Text style={styles.orderNumber}>Order #{item.order_number}</Text>
                        <Text style={styles.orderTime}>{new Date(item.created_at).toLocaleTimeString()}</Text>
                    </View>
                    <View style={[styles.statusBadge, { backgroundColor: getStatusColor(status) }]}>
                        <Text style={styles.statusText}>{status.toUpperCase()}</Text>
                    </View>
                </View>
                <View style={styles.minimalFooter}>
                    <Text style={styles.viewDetailsText}>View Details & Navigate →</Text>
                </View>
            </TouchableOpacity>
        );
    };

    const getStatusColor = (status) => {
        const colors = {
            packed: '#6366f1',
            out_for_delivery: '#f59e0b',
            delivered: '#22c55e',
            cancelled: '#ef4444'
        };
        return colors[status] || '#94a3b8';
    };

    if (loading) {
        return (
            <View style={styles.centered}>
                <ActivityIndicator size="large" color="#22c55e" />
            </View>
        );
    }

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.headerTitle}>My Deliveries</Text>
                <TouchableOpacity onPress={fetchOrders}>
                    <Ionicons name="refresh" size={24} color="#0f172a" />
                </TouchableOpacity>
            </View>

            <FlatList
                data={orders}
                renderItem={renderOrderItem}
                keyExtractor={item => item.id.toString()}
                contentContainerStyle={styles.listContent}
                refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={fetchOrders} />
                }
                ListEmptyComponent={
                    <View style={styles.emptyContainer}>
                        <Ionicons name="bicycle" size={64} color="#cbd5e1" />
                        <Text style={styles.emptyTitle}>No Orders Assigned</Text>
                        <Text style={styles.emptySubtitle}>You'll see orders here when they are assigned to you.</Text>
                    </View>
                }
            />

            {/* Delivery Details Modal */}
            <Modal visible={!!selectedOrder} animationType="slide">
                <SafeAreaView style={{ flex: 1, backgroundColor: 'white' }}>
                    <View style={styles.modalHeader}>
                        <Text style={styles.modalTitle}>Delivery Details #{selectedOrder?.order_number}</Text>
                        <TouchableOpacity onPress={() => setSelectedOrder(null)}>
                            <Ionicons name="close" size={28} color="#0f172a" />
                        </TouchableOpacity>
                    </View>

                    <ScrollView contentContainerStyle={styles.modalBody}>
                        <View style={styles.customerCard}>
                            <View style={styles.infoRow}>
                                <Ionicons name="person" size={20} color="#22c55e" />
                                <Text style={styles.customerNameLarge}>{selectedOrder?.customer_name}</Text>
                            </View>
                            <View style={styles.infoRow}>
                                <Ionicons name="location" size={20} color="#ef4444" />
                                <Text style={styles.detailAddressText}>{selectedOrder?.address?.full_address}</Text>
                            </View>
                            {selectedOrder?.customer_phone && (
                                <TouchableOpacity
                                    style={styles.modalCallBtn}
                                    onPress={() => handleCall(selectedOrder.customer_phone)}
                                >
                                    <Ionicons name="call" size={20} color="white" />
                                    <Text style={styles.callBtnText}>Call Customer</Text>
                                </TouchableOpacity>
                            )}
                        </View>

                        {selectedOrder?.order_status === 'out_for_delivery' && (
                            <View style={styles.mapSection}>
                                <Text style={styles.sectionTitle}>Live Tracking & Route</Text>
                                <View style={styles.modalMapWrapper}>
                                    <DeliveryMap
                                        orderId={selectedOrder?.id}
                                        customerAddress={selectedOrder?.address?.full_address}
                                        isOutForDelivery={true}
                                    />
                                </View>
                            </View>
                        )}

                        <View style={styles.actionSection}>
                            {(!['out_for_delivery', 'delivered', 'cancelled'].includes(selectedOrder?.order_status)) && (
                                <TouchableOpacity
                                    style={styles.modalStartBtn}
                                    onPress={() => {
                                        updateStatus(selectedOrder.id, 'out_for_delivery');
                                        setSelectedOrder(null);
                                    }}
                                    disabled={updating}
                                >
                                    <View style={styles.btnContent}>
                                        <Ionicons name="bicycle" size={24} color="white" />
                                        <Text style={styles.largeBtnText}>Start Delivery</Text>
                                    </View>
                                </TouchableOpacity>
                            )}

                            {selectedOrder?.order_status === 'out_for_delivery' && (
                                <TouchableOpacity
                                    style={styles.modalDeliveredBtn}
                                    onPress={() => {
                                        updateStatus(selectedOrder.id, 'delivered');
                                        setSelectedOrder(null);
                                    }}
                                    disabled={updating}
                                >
                                    <View style={styles.btnContent}>
                                        <Ionicons name="checkmark-circle" size={24} color="white" />
                                        <Text style={styles.largeBtnText}>Mark Delivered</Text>
                                    </View>
                                </TouchableOpacity>
                            )}
                        </View>

                        <View style={{ height: 40 }} />
                    </ScrollView>
                </SafeAreaView>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f1f5f9',
    },
    centered: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 20,
        backgroundColor: 'white',
        borderBottomWidth: 1,
        borderBottomColor: '#e2e8f0',
        paddingTop: Platform.OS === 'ios' ? 0 : 20
    },
    headerTitle: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#0f172a',
    },
    listContent: {
        padding: 16,
    },
    orderCardMinimal: {
        backgroundColor: 'white',
        borderRadius: 16,
        padding: 16,
        marginBottom: 12,
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 4
    },
    orderHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    orderNumber: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#0f172a',
    },
    orderTime: {
        fontSize: 12,
        color: '#94a3b8',
        marginTop: 2
    },
    statusBadge: {
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8,
    },
    statusText: {
        fontSize: 10,
        fontWeight: 'bold',
        color: 'white',
    },
    minimalFooter: {
        marginTop: 12,
        paddingTop: 8,
        borderTopWidth: 1,
        borderTopColor: '#f1f5f9'
    },
    viewDetailsText: {
        color: '#22c55e',
        fontWeight: 'bold'
    },

    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 20,
        borderBottomWidth: 1,
        borderBottomColor: '#f1f5f9'
    },
    modalTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#0f172a'
    },
    modalBody: {
        padding: 20
    },
    customerCard: {
        backgroundColor: '#f8fafc',
        padding: 20,
        borderRadius: 16,
        marginBottom: 20
    },
    infoRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginBottom: 8
    },
    customerNameLarge: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#1e293b'
    },
    detailAddressText: {
        fontSize: 16,
        color: '#64748b',
        flex: 1
    },
    modalCallBtn: {
        backgroundColor: '#22c55e',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 12,
        borderRadius: 12,
        marginTop: 15,
        gap: 10
    },
    callBtnText: {
        color: 'white',
        fontWeight: 'bold',
        fontSize: 16
    },
    mapSection: {
        marginBottom: 20
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#475569',
        marginBottom: 12
    },
    modalMapWrapper: {
        height: 500, // Significantly increased for full-screen feel
        borderRadius: 20,
        overflow: 'hidden',
        backgroundColor: '#f1f5f9',
        borderWidth: 1,
        borderColor: '#e2e8f0',
        elevation: 3,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 8
    },
    actionSection: {
        gap: 12
    },
    modalStartBtn: {
        backgroundColor: '#3b82f6',
        borderRadius: 16,
        padding: 20,
        elevation: 4
    },
    modalDeliveredBtn: {
        backgroundColor: '#22c55e',
        borderRadius: 16,
        padding: 20,
        elevation: 4
    },
    btnContent: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12
    },
    largeBtnText: {
        color: 'white',
        fontWeight: 'bold',
        fontSize: 20
    },
    emptyContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 100,
    },
    emptyTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#475569',
        marginTop: 16,
    },
    emptySubtitle: {
        fontSize: 14,
        color: '#94a3b8',
        textAlign: 'center',
        marginTop: 8,
        paddingHorizontal: 40,
    },
});
