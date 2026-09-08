import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, ActivityIndicator, TouchableOpacity, FlatList } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { supabase } from '../../src/lib/supabase';

export default function AdminDashboard() {
    const router = useRouter();
    const [stats, setStats] = useState({
        todayOrders: 0,
        todayRevenue: 0,
        pendingOrders: 0,
        totalProducts: 0,
        activeUsers: 0,
        conversionRate: 0
    });
    const [recentOrders, setRecentOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [selectedOrder, setSelectedOrder] = useState(null);
    const [orderDetails, setOrderDetails] = useState(null);
    const [fetchingDetails, setFetchingDetails] = useState(false);

    const fetchDashboardData = useCallback(async () => {
        try {
            setRefreshing(true);
            const today = new Date().toISOString().split('T')[0];

            // 1. Today's Orders & Revenue (using created_at for reliability)
            const { data: todayData } = await supabase
                .from('orders')
                .select('final_amount, created_at')
                .gte('created_at', `${today}T00:00:00`)
                .lte('created_at', `${today}T23:59:59`);

            const todayOrdersCount = todayData?.length || 0;
            const todayRevenueCount = todayData?.reduce((sum, o) => sum + (Number(o.final_amount) || 0), 0) || 0;

            // 2. Pending Orders (Requires Assignment)
            const { data: pendingData } = await supabase
                .from('orders')
                .select('id')
                .is('delivery_boy_id', null)
                .neq('order_status', 'delivered')
                .neq('order_status', 'cancelled')
                .neq('order_status', 'pending_payment');

            // 3. Total Products
            const { count: productCount } = await supabase
                .from('products')
                .select('*', { count: 'exact', head: true });

            // 4. Active Users
            const { count: userCount } = await supabase
                .from('profiles')
                .select('*', { count: 'exact', head: true });

            setStats({
                todayOrders: todayOrdersCount,
                todayRevenue: todayRevenueCount,
                pendingOrders: pendingData?.length || 0,
                totalProducts: productCount || 0,
                activeUsers: userCount || 0,
                conversionRate: 0
            });

            // 5. Recent Orders — fetch without join (no FK between orders and profiles)
            const { data: recent } = await supabase
                .from('orders')
                .select(`
                    id,
                    order_number,
                    final_amount,
                    order_status,
                    placed_at,
                    created_at,
                    user_id
                `)
                .neq('order_status', 'pending_payment')
                .order('created_at', { ascending: false })
                .limit(10);

            // Separately fetch names for those user_ids
            let ordersWithNames = recent || [];
            if (ordersWithNames.length > 0) {
                const userIds = [...new Set(ordersWithNames.map(o => o.user_id).filter(Boolean))];
                const { data: profiles } = await supabase
                    .from('profiles')
                    .select('id, name')
                    .in('id', userIds);

                const nameMap = {};
                (profiles || []).forEach(p => { nameMap[p.id] = p.name; });

                ordersWithNames = ordersWithNames.map(o => ({
                    ...o,
                    user: { name: nameMap[o.user_id] || 'Customer' }
                }));
            }

            setRecentOrders(ordersWithNames);


        } catch (error) {
            console.error('Dashboard fetch error:', error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    const fetchOrderDetails = async (order) => {
        setSelectedOrder(order);
        setFetchingDetails(true);
        try {
            const { data, error } = await supabase
                .from('orders')
                .select(`
                    *,
                    items:order_items (*),
                    address:addresses (*)
                `)
                .eq('id', order.id)
                .single();

            if (error) throw error;
            setOrderDetails(data);
        } catch (err) {
            console.error('Details error:', err);
        } finally {
            setFetchingDetails(false);
        }
    };

    useFocusEffect(
        useCallback(() => {
            fetchDashboardData();
        }, [fetchDashboardData])
    );

    const formatPrice = (amount) => `₹${parseFloat(amount || 0).toFixed(2)}`;

    const getStatusColor = (status) => {
        const colors = {
            placed: '#667eea',
            confirmed: '#4299e1',
            preparing: '#ed8936',
            packed: '#48bb78',
            out_for_delivery: '#9f7aea',
            delivered: '#38a169',
            cancelled: '#f56565'
        };
        return colors[status] || '#718096';
    };

    if (loading) {
        return (
            <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#dc2626" />
            </View>
        );
    }

    return (
        <ScrollView
            style={styles.container}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={fetchDashboardData} />}
        >
            {/* Page Header */}
            <View style={styles.header}>
                <View style={styles.headerContent}>
                    <Text style={styles.headerTitle}>Admin Dashboard</Text>
                    <Text style={styles.headerSubtitle}>Welcome back, Admin! Here's what's happening today.</Text>
                </View>
                <TouchableOpacity style={styles.refreshBtn} onPress={fetchDashboardData}>
                    <Text style={styles.refreshIcon}>🔄</Text>
                    <Text style={styles.refreshText}>Refresh</Text>
                </TouchableOpacity>
            </View>

            {/* Stats Grid */}
            <View style={styles.statsGrid}>
                <View style={[styles.statCard, styles.statPrimary]}>
                    <Text style={styles.statIcon}>📦</Text>
                    <View style={styles.statContent}>
                        <Text style={styles.statValue}>{stats.todayOrders}</Text>
                        <Text style={styles.statLabel}>Today's Orders</Text>
                    </View>
                </View>

                <View style={[styles.statCard, styles.statSuccess]}>
                    <Text style={styles.statIcon}>💰</Text>
                    <View style={styles.statContent}>
                        <Text style={styles.statValue}>{formatPrice(stats.todayRevenue)}</Text>
                        <Text style={styles.statLabel}>Today's Revenue</Text>
                    </View>
                </View>

                <View style={[styles.statCard, styles.statWarning]}>
                    <Text style={styles.statIcon}>⏳</Text>
                    <View style={styles.statContent}>
                        <Text style={styles.statValue}>{stats.pendingOrders}</Text>
                        <Text style={styles.statLabel}>Pending Orders</Text>
                    </View>
                </View>

                <View style={[styles.statCard, styles.statInfo]}>
                    <Text style={styles.statIcon}>👥</Text>
                    <View style={styles.statContent}>
                        <Text style={styles.statValue}>{stats.activeUsers}</Text>
                        <Text style={styles.statLabel}>Active Users</Text>
                    </View>
                </View>
            </View>

            {/* Recent Orders Section */}
            <View style={styles.section}>
                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>Recent Orders</Text>
                    <TouchableOpacity onPress={() => router.push('/(admin)/orders')}>
                        <Text style={styles.viewAllLink}>View All →</Text>
                    </TouchableOpacity>
                </View>

                {recentOrders.length === 0 ? (
                    <View style={styles.emptyState}>
                        <Text style={styles.emptyText}>No recent orders</Text>
                    </View>
                ) : (
                    <FlatList
                        data={recentOrders}
                        keyExtractor={(item) => item.id}
                        scrollEnabled={false}
                        renderItem={({ item }) => (
                            <TouchableOpacity style={styles.orderCardMinimal} onPress={() => fetchOrderDetails(item)}>
                                <View style={styles.orderRow}>
                                    <Text style={styles.orderNumber}>#{item.order_number}</Text>
                                    <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item.order_status) + '20' }]}>
                                        <Text style={[styles.statusText, { color: getStatusColor(item.order_status) }]}>
                                            {item.order_status?.toUpperCase()}
                                        </Text>
                                    </View>
                                </View>
                                <Text style={styles.cardSubtitle}>{item.user?.name} • {formatPrice(item.final_amount)}</Text>
                            </TouchableOpacity>
                        )}
                    />
                )}
            </View>

            {/* Quick Actions */}
            <View style={styles.quickActionsSection}>
                <Text style={styles.sectionTitle}>Quick Actions</Text>

                <TouchableOpacity
                    style={styles.actionBtn}
                    onPress={() => router.push('/(admin)/products')}
                >
                    <Text style={styles.actionIcon}>➕</Text>
                    <Text style={styles.actionText}>Add Product</Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.actionBtn}
                    onPress={() => router.push('/(admin)/orders')}
                >
                    <Text style={styles.actionIcon}>📦</Text>
                    <Text style={styles.actionText}>Manage Orders</Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.actionBtn}
                    onPress={() => router.push('/(admin)/users')}
                >
                    <Text style={styles.actionIcon}>👥</Text>
                    <Text style={styles.actionText}>Manage Users</Text>
                </TouchableOpacity>
            </View>
            {/* Order Details Modal */}
            <Modal visible={!!selectedOrder} animationType="slide">
                <SafeAreaView style={{ flex: 1, backgroundColor: 'white' }}>
                    <View style={styles.modalHeader}>
                        <Text style={styles.modalTitle}>Order Details #{selectedOrder?.order_number}</Text>
                        <TouchableOpacity onPress={() => { setSelectedOrder(null); setOrderDetails(null); }}>
                            <Ionicons name="close" size={28} color="#334155" />
                        </TouchableOpacity>
                    </View>

                    {fetchingDetails ? (
                        <ActivityIndicator size="large" style={{ marginTop: 50 }} />
                    ) : (
                        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20 }}>
                            <View style={styles.infoSection}>
                                <Text style={styles.sectionTitle}>Status: {selectedOrder?.order_status?.toUpperCase()}</Text>
                                <Text>Customer: {selectedOrder?.user?.name}</Text>
                                <Text>Total Amount: {formatPrice(selectedOrder?.final_amount)}</Text>
                                <Text>Time: {new Date(selectedOrder?.placed_at).toLocaleString()}</Text>
                            </View>

                            <View style={styles.mapContainer}>
                                <Text style={styles.sectionTitle}>Delivery Location</Text>
                                <View style={styles.mapWrapper}>
                                    <DeliveryMap
                                        orderId={selectedOrder?.id}
                                        customerAddress={orderDetails?.address?.full_address}
                                        isOutForDelivery={selectedOrder?.order_status === 'out_for_delivery'}
                                    />
                                </View>
                                <Text style={styles.addressText}>{orderDetails?.address?.full_address}</Text>
                            </View>

                            <View style={styles.itemsSection}>
                                <Text style={styles.sectionTitle}>Items</Text>
                                {orderDetails?.items?.map((it, idx) => (
                                    <View key={idx} style={styles.itemRow}>
                                        <Text style={{ flex: 1 }}>{it.product_name} x {it.quantity}</Text>
                                        <Text>{formatPrice(it.price * it.quantity)}</Text>
                                    </View>
                                ))}
                            </View>
                            <View style={{ height: 40 }} />
                        </ScrollView>
                    )}
                </SafeAreaView>
            </Modal>
        </ScrollView>
    );
}

import { Modal, SafeAreaView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import DeliveryMap from '../../src/components/DeliveryMap';

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f8fafc'
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#f8fafc'
    },

    // Header
    header: {
        backgroundColor: 'white',
        padding: 20,
        marginBottom: 16,
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4
    },
    headerContent: {
        marginBottom: 12
    },
    headerTitle: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#0f172a',
        marginBottom: 4
    },
    headerSubtitle: {
        fontSize: 14,
        color: '#64748b'
    },
    refreshBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#dc2626',
        paddingVertical: 10,
        paddingHorizontal: 16,
        borderRadius: 8,
        alignSelf: 'flex-start'
    },
    refreshIcon: {
        fontSize: 16,
        marginRight: 8
    },
    refreshText: {
        color: 'white',
        fontWeight: 'bold'
    },

    // Stats Grid
    statsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        padding: 10,
        gap: 12
    },
    statCard: {
        width: '47%',
        backgroundColor: 'white',
        padding: 16,
        borderRadius: 12,
        borderLeftWidth: 4,
        elevation: 3,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4
    },
    statPrimary: {
        borderLeftColor: '#667eea'
    },
    statSuccess: {
        borderLeftColor: '#38a169'
    },
    statWarning: {
        borderLeftColor: '#ed8936'
    },
    statInfo: {
        borderLeftColor: '#4299e1'
    },
    statIcon: {
        fontSize: 28,
        marginBottom: 8
    },
    statContent: {
        gap: 4
    },
    statValue: {
        fontSize: 22,
        fontWeight: 'bold',
        color: '#0f172a'
    },
    statLabel: {
        fontSize: 12,
        color: '#64748b'
    },

    // Section
    section: {
        padding: 16
    },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#0f172a'
    },
    viewAllLink: {
        color: '#dc2626',
        fontWeight: '600',
        fontSize: 14
    },

    // Orders
    orderCard: {
        backgroundColor: 'white',
        padding: 16,
        borderRadius: 12,
        marginBottom: 12,
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2
    },
    orderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 8
    },
    orderNumber: {
        fontWeight: 'bold',
        fontSize: 16,
        color: '#0f172a'
    },
    orderAmount: {
        fontWeight: 'bold',
        fontSize: 16,
        color: '#dc2626'
    },
    customerName: {
        color: '#475569',
        fontSize: 14
    },
    statusBadge: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12
    },
    statusText: {
        color: 'white',
        fontSize: 10,
        fontWeight: 'bold'
    },
    orderDate: {
        color: '#94a3b8',
        fontSize: 12,
        marginTop: 4
    },
    orderCardMinimal: { backgroundColor: 'white', padding: 16, borderRadius: 12, marginBottom: 10, elevation: 1 },
    cardSubtitle: { color: '#64748b', fontSize: 13, marginTop: 4 },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
    modalTitle: { fontSize: 18, fontWeight: 'bold' },
    infoSection: { backgroundColor: '#f8fafc', padding: 16, borderRadius: 12, marginBottom: 20 },
    mapContainer: { marginBottom: 20 },
    mapWrapper: { height: 250, borderRadius: 12, overflow: 'hidden', backgroundColor: '#f1f5f9' },
    addressText: { color: '#64748b', marginTop: 8, fontSize: 14 },
    itemsSection: { backgroundColor: '#f8fafc', padding: 16, borderRadius: 12 },
    itemRow: { flexDirection: 'row', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
    emptyState: {
        backgroundColor: 'white',
        padding: 40,
        borderRadius: 12,
        alignItems: 'center'
    },
    emptyText: {
        color: '#94a3b8',
        fontSize: 14
    },

    // Quick Actions
    quickActionsSection: {
        padding: 16,
        paddingBottom: 40
    },
    actionBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'white',
        padding: 16,
        borderRadius: 12,
        marginBottom: 12,
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2
    },
    actionIcon: {
        fontSize: 24,
        marginRight: 12
    },
    actionText: {
        fontSize: 16,
        fontWeight: '600',
        color: '#0f172a'
    }
});
