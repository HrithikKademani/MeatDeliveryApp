import React, { useState, useEffect, useCallback } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    ActivityIndicator, Modal, Image, Dimensions, RefreshControl
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';
import { supabase } from '../../src/lib/supabase';
import DeliveryMap from '../../src/components/DeliveryMap';

const { width, height } = Dimensions.get('window');

// Status Helper
const getStatusInfo = (status) => {
    const statusMap = {
        placed: { text: 'Order Placed', color: '#667eea', icon: '📝' },
        confirmed: { text: 'Confirmed', color: '#4299e1', icon: '✅' },
        preparing: { text: 'Preparing', color: '#ed8936', icon: '👨🍳' },
        packed: { text: 'Packed', color: '#48bb78', icon: '📦' },
        out_for_delivery: { text: 'Out for Delivery', color: '#9f7aea', icon: '🚚' },
        delivered: { text: 'Delivered', color: '#38a169', icon: '🏠' },
        cancelled: { text: 'Cancelled', color: '#f56565', icon: '❌' }
    };
    return statusMap[status] || { text: status, color: '#718096', icon: '📋' };
};

export default function OrdersPage() {
    const { user } = useAuth();
    const router = useRouter();

    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('all');
    const [selectedOrder, setSelectedOrder] = useState(null);
    const [refreshing, setRefreshing] = useState(false);

    // Fetch Orders
    const fetchOrders = useCallback(async () => {
        if (!user) return;
        setLoading(true);
        try {
            // Fetch: Orders -> Order Items -> Product Variations -> Product
            // Note: Adjusting query for Supabase structure
            const { data, error } = await supabase
                .from('orders')
                .select(`
                    *,
                    items:order_items (
                        quantity,
                        price,
                        product_name,
                        weight,
                        variation:product_variations (
                           product:products (
                               name
                           )
                        )
                    ),
                    address:addresses (
                        full_address, landmark, pincode, city, state
                    )
                `)
                .eq('user_id', user.id)
                .neq('order_status', 'pending_payment')
                .order('created_at', { ascending: false });

            if (error) throw error;

            // Format Data
            const formatted = data.map(order => ({
                ...order,
                items: order.items?.map(i => ({
                    product_name: i.product_name || i.variation?.product?.name || 'Unknown Item',
                    quantity: i.quantity,
                    price: i.price
                })),
                full_address: order.address ? `${order.address.full_address}, ${order.address.city}, ${order.address.pincode}` : 'Address Unavailable',
                delivery_boy_name: null // delivery_agent relation removed temporarily
            }));

            setOrders(formatted);
        } catch (err) {
            console.error('Fetch orders error:', err);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [user]);

    useFocusEffect(
        useCallback(() => {
            fetchOrders();
        }, [fetchOrders])
    );

    useEffect(() => {
        fetchOrders();

        // Realtime Order Updates
        const subscription = supabase
            .channel('public:orders')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `user_id=eq.${user?.id}` },
                (payload) => {
                    // Refresh list on any change
                    fetchOrders();
                })
            .subscribe();

        return () => {
            supabase.removeChannel(subscription);
        };
    }, [fetchOrders, user]);

    // ─── TAB LOGIC ──────────────────────────────────────────────────────────
    const [viewMode, setViewMode] = useState('ongoing'); // 'ongoing' or 'history'

    const ongoingStatuses = ['placed', 'confirmed', 'preparing', 'packed', 'out_for_delivery'];
    const historyStatuses = ['delivered', 'cancelled'];

    const filteredOrders = orders.filter(o => {
        if (viewMode === 'ongoing') {
            // Show any order that isn't delivered or cancelled in the ongoing tab
            return ongoingStatuses.includes(o.order_status);
        } else {
            // Show delivered/cancelled orders in history
            return historyStatuses.includes(o.order_status);
        }
    });

    // Timeline Component
    const Timeline = ({ status }) => {
        const steps = ['placed', 'confirmed', 'preparing', 'packed', 'out_for_delivery', 'delivered'];
        // Map status to step index
        const currentStepIndex = steps.indexOf(status);
        const displaySteps = [
            { label: 'Ordered', status: 'placed' },
            { label: 'Confirmed', status: 'confirmed' },
            { label: 'Preparing', status: 'preparing' },
            { label: 'Packed', status: 'packed' },
            { label: 'On Way', status: 'out_for_delivery' },
            { label: 'Delivered', status: 'delivered' }
        ];

        return (
            <View style={styles.timelineContainer}>
                {displaySteps.map((step, index) => {
                    const isCompleted = steps.indexOf(step.status) <= currentStepIndex;
                    const isActive = steps.indexOf(step.status) === currentStepIndex;

                    return (
                        <View key={step.status} style={styles.timelineStep}>
                            <View style={[styles.timelineDot, isCompleted && styles.timelineDotCompleted, isActive && styles.timelineDotActive]} />
                            {index < displaySteps.length - 1 && (
                                <View style={[styles.timelineLine, isCompleted && styles.timelineLineCompleted]} />
                            )}
                            <Text style={[styles.timelineLabel, isActive && styles.timelineLabelActive]}>{step.label}</Text>
                        </View>
                    );
                })}
            </View>
        );
    };

    if (loading && !refreshing) {
        return <View style={styles.center}><ActivityIndicator size="large" color="#dc2626" /></View>;
    }

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.headerTitle}>Orders</Text>
                <Text style={styles.headerSubtitle}>Manage and track your purchases</Text>
            </View>

            {/* View Mode Toggle */}
            <View style={styles.modeToggleContainer}>
                <TouchableOpacity
                    style={[styles.modeTab, viewMode === 'ongoing' && styles.modeTabActive]}
                    onPress={() => setViewMode('ongoing')}
                >
                    <Text style={[styles.modeTabText, viewMode === 'ongoing' && styles.modeTabTextActive]}>Ongoing</Text>
                    {viewMode === 'ongoing' && <View style={styles.modeIndicator} />}
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.modeTab, viewMode === 'history' && styles.modeTabActive]}
                    onPress={() => setViewMode('history')}
                >
                    <Text style={[styles.modeTabText, viewMode === 'history' && styles.modeTabTextActive]}>History</Text>
                    {viewMode === 'history' && <View style={styles.modeIndicator} />}
                </TouchableOpacity>
            </View>

            {/* Orders List */}
            {filteredOrders.length === 0 ? (
                <View style={styles.emptyContainer}>
                    <Text style={styles.emptyIcon}>{viewMode === 'ongoing' ? '🚚' : '📚'}</Text>
                    <Text style={styles.emptyTitle}>
                        {viewMode === 'ongoing' ? "No active orders today" : "No order history"}
                    </Text>
                    <Text style={styles.emptySubtitle}>
                        {viewMode === 'ongoing'
                            ? "Ongoing orders appear here until they are delivered."
                            : "Your delivered and past orders will be archived here."}
                    </Text>
                    {viewMode === 'ongoing' && (
                        <TouchableOpacity style={styles.browseBtn} onPress={() => router.push('/(customer)/home')}>
                            <Text style={styles.browseBtnText}>Order Something Now</Text>
                        </TouchableOpacity>
                    )}
                </View>
            ) : (
                <ScrollView
                    contentContainerStyle={styles.listContent}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchOrders(); }} />}
                >
                    {filteredOrders.map(order => {
                        const statusInfo = getStatusInfo(order.order_status);
                        return (
                            <TouchableOpacity key={order.id} style={styles.orderCard} onPress={() => setSelectedOrder(order)}>
                                <View style={styles.cardHeader}>
                                    <View>
                                        <Text style={styles.orderId}>Order #{order.order_number}</Text>
                                        <Text style={styles.orderDate}>
                                            {new Date(order.created_at).toLocaleDateString()} • ₹{order.final_amount}
                                        </Text>
                                    </View>
                                    <View style={[styles.statusBadge, { backgroundColor: statusInfo.color + '20' }]}>
                                        <Text style={[styles.statusText, { color: statusInfo.color }]}>{statusInfo.text}</Text>
                                    </View>
                                </View>
                                <View style={styles.cardFooterMinimal}>
                                    <Text style={styles.viewDetailsText}>
                                        {order.order_status === 'out_for_delivery' ? '📍 Track Live →' : 'View Details →'}
                                    </Text>
                                </View>
                            </TouchableOpacity>
                        );
                    })}
                </ScrollView>
            )}

            {/* Order Details Modal */}
            <Modal visible={!!selectedOrder} animationType="slide" presentationStyle="pageSheet">
                <View style={styles.modalContainer}>
                    {selectedOrder && (
                        <>
                            <View style={styles.modalHeader}>
                                <Text style={styles.modalTitle}>Order #{selectedOrder.order_number}</Text>
                                <TouchableOpacity onPress={() => setSelectedOrder(null)} style={styles.closeBtn}>
                                    <Ionicons name="close" size={24} color="#0f172a" />
                                </TouchableOpacity>
                            </View>

                            <ScrollView contentContainerStyle={styles.modalBody}>
                                {/* Info Grid */}
                                <View style={styles.infoGrid}>
                                    <View style={styles.infoGroup}>
                                        <Text style={styles.groupTitle}>Order Info</Text>
                                        <Text style={styles.infoText}>Status: {getStatusInfo(selectedOrder.order_status).text}</Text>
                                        <Text style={styles.infoText}>Date: {new Date(selectedOrder.created_at).toLocaleString()}</Text>
                                        <Text style={styles.infoText}>Amount: ₹{selectedOrder.final_amount}</Text>
                                    </View>
                                    <View style={styles.infoGroup}>
                                        <Text style={styles.groupTitle}>Customer Details</Text>
                                        <Text style={styles.infoText}>{selectedOrder.full_address}</Text>
                                        <Text style={styles.infoText}>
                                            Mode: {selectedOrder.payment_method === 'cod' ? 'Cash on Delivery (COD)' : 'Online Paid (UPI)'}
                                        </Text>
                                    </View>
                                </View>

                                {/* Detailed Payment Info for Online Payments */}
                                {selectedOrder.payment_method !== 'cod' && selectedOrder.razorpay_payment_id && (
                                    <View style={styles.paymentDetailsCard}>
                                        <Text style={styles.groupTitle}>Online Transaction Records</Text>
                                        <View style={styles.transactionRow}>
                                            <Text style={styles.transactionLabel}>Amount Paid:</Text>
                                            <Text style={styles.transactionValue}>₹{selectedOrder.final_amount}</Text>
                                        </View>
                                        <View style={styles.transactionRow}>
                                            <Text style={styles.transactionLabel}>Transaction ID:</Text>
                                            <Text style={styles.transactionValue}>{selectedOrder.razorpay_payment_id}</Text>
                                        </View>
                                        <View style={styles.transactionRow}>
                                            <Text style={styles.transactionLabel}>Razorpay Order:</Text>
                                            <Text style={styles.transactionValue}>{selectedOrder.razorpay_order_id}</Text>
                                        </View>
                                    </View>
                                )}

                                {selectedOrder.order_status === 'out_for_delivery' && (
                                    <View style={styles.mapContainer}>
                                        <Text style={styles.sectionHeader}>Live Tracking</Text>
                                        <View style={styles.mapWrapper}>
                                            <DeliveryMap
                                                orderId={selectedOrder.id}
                                                customerAddress={selectedOrder.full_address}
                                                isOutForDelivery={true}
                                            />
                                        </View>
                                    </View>
                                )}

                                <Timeline status={selectedOrder.order_status} />

                                {/* Items */}
                                <Text style={styles.sectionHeader}>Items ({selectedOrder.items?.length || 0})</Text>
                                <View style={styles.itemsList}>
                                    {selectedOrder.items?.map((item, idx) => (
                                        <View key={idx} style={styles.itemRow}>
                                            <Text style={styles.itemName}>{item.product_name} <Text style={styles.itemQty}>x{item.quantity}</Text></Text>
                                            <Text style={styles.itemPrice}>₹{item.price * item.quantity}</Text>
                                        </View>
                                    ))}
                                </View>
                            </ScrollView>
                        </>
                    )}
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f8fafc' },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    header: { padding: 20, backgroundColor: 'white', borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
    headerTitle: { fontSize: 24, fontWeight: 'bold', color: '#0f172a' },
    headerSubtitle: { color: '#64748b' },

    modeToggleContainer: {
        flexDirection: 'row',
        backgroundColor: 'white',
        paddingHorizontal: 16,
        borderBottomWidth: 1,
        borderBottomColor: '#f1f5f9'
    },
    modeTab: {
        paddingVertical: 14,
        marginRight: 24,
        position: 'relative'
    },
    modeTabActive: {},
    modeTabText: {
        fontSize: 14,
        fontWeight: 'bold',
        color: '#94a3b8'
    },
    modeTabTextActive: {
        color: '#dc2626'
    },
    modeIndicator: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        height: 3,
        backgroundColor: '#dc2626',
        borderRadius: 3
    },

    filtersContainer: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#e2e8f0', backgroundColor: 'white' },
    filtersScroll: { paddingHorizontal: 16 },
    filterBtn: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: 20, backgroundColor: '#f1f5f9', marginRight: 8 },
    filterBtnActive: { backgroundColor: '#dc2626' },
    filterText: { color: '#64748b', fontWeight: '600' },
    filterTextActive: { color: 'white' },

    listContent: { padding: 16 },
    orderCard: { backgroundColor: 'white', borderRadius: 12, marginBottom: 16, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 5, elevation: 2, padding: 16 },
    cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 },
    orderId: { fontSize: 16, fontWeight: 'bold', color: '#0f172a' },
    orderDate: { fontSize: 12, color: '#64748b' },
    statusBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
    statusText: { fontSize: 12, fontWeight: '600' },

    cardBody: { marginBottom: 16 },
    detailRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
    detailLabel: { color: '#64748b', fontSize: 14 },
    detailValue: { color: '#0f172a', fontWeight: '500', fontSize: 14, flex: 1, textAlign: 'right' },

    // Timeline styles
    timelineContainer: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 16 },
    timelineStep: { alignItems: 'center', flex: 1 },
    timelineDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#cbd5e1', marginBottom: 4, zIndex: 1 },
    timelineDotCompleted: { backgroundColor: '#16a34a' },
    timelineDotActive: { backgroundColor: '#dc2626', width: 12, height: 12, borderRadius: 6 },
    timelineLine: { position: 'absolute', top: 5, left: '50%', right: '-50%', height: 2, backgroundColor: '#cbd5e1', zIndex: 0 },
    timelineLineCompleted: { backgroundColor: '#16a34a' },
    timelineLabel: { fontSize: 8, color: '#94a3b8', textAlign: 'center' },
    timelineLabelActive: { color: '#dc2626', fontWeight: 'bold' },

    statusInfoBox: { padding: 12, backgroundColor: '#f8fafc', borderRadius: 8, alignItems: 'center', marginBottom: 16 },
    statusInfoText: { color: '#64748b', fontStyle: 'italic' },
    miniMap: { padding: 12, backgroundColor: '#eff6ff', borderRadius: 8, alignItems: 'center', marginBottom: 16, borderWidth: 1, borderColor: '#bfdbfe' },
    miniMapText: { color: '#2563eb', fontWeight: '600' },

    cardFooterMinimal: { marginTop: 8, borderTopWidth: 1, borderTopColor: '#f1f5f9', paddingTop: 8 },
    viewDetailsText: { color: '#dc2626', fontWeight: 'bold', fontSize: 13 },
    footerBtn: { flex: 1, padding: 10, borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, alignItems: 'center' },
    primaryBtn: { backgroundColor: '#dc2626', borderColor: '#dc2626' },
    footerBtnText: { color: '#475569', fontWeight: '600' },

    // Empty State
    emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
    emptyIcon: { fontSize: 64, marginBottom: 20 },
    emptyTitle: { fontSize: 24, fontWeight: 'bold', color: '#0f172a', marginBottom: 8 },
    emptySubtitle: { color: '#64748b', marginBottom: 24, textAlign: 'center' },
    browseBtn: { backgroundColor: '#dc2626', paddingVertical: 12, paddingHorizontal: 24, borderRadius: 8 },
    browseBtnText: { color: 'white', fontWeight: 'bold' },

    // Modal
    modalContainer: { flex: 1, backgroundColor: 'white', paddingTop: 20 },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', padding: 20, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
    modalTitle: { fontSize: 20, fontWeight: 'bold', color: '#0f172a' },
    modalBody: { padding: 20 },
    infoGrid: { flexDirection: 'row', gap: 16, marginBottom: 24 },
    infoGroup: { flex: 1, backgroundColor: '#f8fafc', padding: 12, borderRadius: 12 },
    groupTitle: { fontWeight: '700', marginBottom: 8, color: '#334155' },
    infoText: { fontSize: 12, color: '#475569', marginBottom: 4 },
    paymentDetailsCard: { backgroundColor: '#f0fdf4', padding: 14, borderRadius: 12, marginBottom: 24, borderWidth: 1, borderColor: '#bbf7d0' },
    transactionRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
    transactionLabel: { fontSize: 12, color: '#166534', fontWeight: '500' },
    transactionValue: { fontSize: 12, color: '#14532d', fontWeight: 'bold' },
    sectionHeader: { fontSize: 16, fontWeight: 'bold', color: '#0f172a', marginBottom: 12, marginTop: 8 },
    itemsList: { backgroundColor: '#f8fafc', borderRadius: 12, padding: 12, marginBottom: 24 },
    itemRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
    itemName: { color: '#0f172a', fontWeight: '500' },
    itemQty: { color: '#64748b' },
    itemPrice: { fontWeight: 'bold', color: '#0f172a' },
    mapContainer: { marginTop: 12 },
    mapWrapper: {
        height: 450,
        borderRadius: 16,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: '#e2e8f0',
        backgroundColor: '#f1f5f9'
    }
});
