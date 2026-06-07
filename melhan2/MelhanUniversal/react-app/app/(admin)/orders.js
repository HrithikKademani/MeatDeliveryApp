import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Alert, Modal, ScrollView } from 'react-native';
import { supabase } from '../../../src/lib/supabase';
import { Ionicons } from '@expo/vector-icons';

export default function AdminOrders() {
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('all');
    const [riders, setRiders] = useState([]);
    const [assigningOrder, setAssigningOrder] = useState(null);
    const [statusUpdateOrder, setStatusUpdateOrder] = useState(null);

    const fetchOrders = useCallback(async () => {
        setLoading(true);
        try {
            let query = supabase
                .from('orders')
                .select('*')
                .order('placed_at', { ascending: false });

            if (filter !== 'all') {
                query = query.eq('order_status', filter);
            }

            const { data, error } = await query;
            if (error) throw error;

            // Manual join for customer names
            const userIds = [...new Set(data.map(o => o.user_id).filter(Boolean))];
            let profilesMap = {};
            if (userIds.length > 0) {
                const { data: profiles } = await supabase.from('profiles').select('id, name').in('id', userIds);
                profiles?.forEach(p => profilesMap[p.id] = p);
            }

            const enriched = data.map(o => ({
                ...o,
                customer_name: profilesMap[o.user_id]?.name || 'Unknown'
            }));

            setOrders(enriched);
        } catch (err) {
            console.error('Fetch orders error:', err);
            Alert.alert('Error', 'Failed to load orders');
        } finally {
            setLoading(false);
        }
    }, [filter]);

    const fetchRiders = async () => {
        try {
            // Fetch users with role 'delivery_boy' from profiles
            const { data, error } = await supabase
                .from('profiles')
                .select('id, name, phone')
                .eq('role', 'delivery_boy');

            if (error) throw error;
            setRiders(data || []);
        } catch (err) {
            console.error('Fetch riders error:', err);
        }
    };

    useEffect(() => {
        fetchOrders();
        fetchRiders();

        // Realtime Subscription
        const subscription = supabase
            .channel('admin_orders')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => {
                fetchOrders(); // Refresh on any order change
            })
            .subscribe();

        return () => {
            supabase.removeChannel(subscription);
        };
    }, [fetchOrders]);

    const updateStatus = async (orderId, newStatus) => {
        try {
            const { error } = await supabase
                .from('orders')
                .update({ order_status: newStatus })
                .eq('id', orderId);

            if (error) throw error;
            fetchOrders();
        } catch (err) {
            Alert.alert('Error', 'Failed to update status');
        }
    };

    const assignRider = async (riderId) => {
        if (!assigningOrder) return;
        try {
            // FIXED: Do NOT auto-change status when assigning rider
            const { error } = await supabase
                .from('orders')
                .update({ delivery_boy_id: riderId })
                .eq('id', assigningOrder.id);

            if (error) throw error;
            Alert.alert('Success', 'Rider assigned. Status unchanged.');
            setAssigningOrder(null);
            fetchOrders();
        } catch (err) {
            Alert.alert('Error', 'Failed to assign rider');
        }
    };

    const getStatusColor = (status) => {
        const colors = {
            placed: '#667eea', confirmed: '#4299e1', preparing: '#ed8936',
            packed: '#48bb78', out_for_delivery: '#9f7aea', delivered: '#38a169', cancelled: '#f56565'
        };
        return colors[status] || '#718096';
    };

    const renderOrderItem = ({ item }) => (
        <View style={styles.card}>
            <View style={styles.headerRow}>
                <Text style={styles.orderId}>#{item.order_number}</Text>
                <View style={[styles.badge, { backgroundColor: getStatusColor(item.order_status) }]}>
                    <Text style={styles.badgeText}>{item.order_status?.replace('_', ' ').toUpperCase()}</Text>
                </View>
            </View>

            <Text style={styles.customer}>👤 {item.customer_name}</Text>
            <Text style={styles.date}>📅 {new Date(item.placed_at).toLocaleString()}</Text>
            <Text style={styles.amount}>💰 ₹{item.final_amount}</Text>

            <View style={styles.actions}>
                <TouchableOpacity
                    style={[styles.btn, styles.btnOutline]}
                    onPress={() => setStatusUpdateOrder(item)}
                >
                    <Text style={styles.btnTextOutline}>Update Status</Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={[styles.btn, styles.btnPrimary]}
                    onPress={() => setAssigningOrder(item)}
                >
                    <Text style={styles.btnTextPrimary}>Assign Rider</Text>
                </TouchableOpacity>
            </View>
        </View>
    );

    return (
        <View style={styles.container}>
            <View style={styles.filterRow}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    {['all', 'placed', 'confirmed', 'preparing', 'packed', 'out_for_delivery', 'delivered', 'cancelled'].map(f => (
                        <TouchableOpacity
                            key={f}
                            style={[styles.filterChip, filter === f && styles.filterActive]}
                            onPress={() => setFilter(f)}
                        >
                            <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>
                                {f.replace(/_/g, ' ').toUpperCase()}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </ScrollView>
            </View>

            {loading ? <ActivityIndicator size="large" style={{ marginTop: 20 }} /> : (
                <FlatList
                    data={orders}
                    keyExtractor={o => o.id}
                    renderItem={renderOrderItem}
                    contentContainerStyle={{ padding: 16 }}
                />
            )}

            {/* Status Selection Modal */}
            <Modal visible={!!statusUpdateOrder} transparent animationType="fade">
                <View style={styles.modalBg}>
                    <TouchableOpacity style={{ flex: 1 }} onPress={() => setStatusUpdateOrder(null)} />
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>Update Status for #{statusUpdateOrder?.order_number}</Text>
                        <ScrollView>
                            {[
                                { label: 'Placed', value: 'placed' },
                                { label: 'Confirmed', value: 'confirmed' },
                                { label: 'Preparing', value: 'preparing' },
                                { label: 'Packed', value: 'packed' },
                                { label: 'Out for Delivery', value: 'out_for_delivery' },
                                { label: 'Delivered', value: 'delivered' },
                                { label: 'Cancelled', value: 'cancelled' },
                            ].map((s) => (
                                <TouchableOpacity
                                    key={s.value}
                                    style={styles.statusSelectItem}
                                    onPress={() => {
                                        updateStatus(statusUpdateOrder.id, s.value);
                                        setStatusUpdateOrder(null);
                                    }}
                                >
                                    <View style={[styles.statusDot, { backgroundColor: getStatusColor(s.value) }]} />
                                    <Text style={styles.statusSelectText}>{s.label}</Text>
                                    {statusUpdateOrder?.order_status === s.value && (
                                        <Ionicons name="checkmark-circle" size={20} color="#dc2626" />
                                    )}
                                </TouchableOpacity>
                            ))}
                        </ScrollView>
                        <TouchableOpacity style={styles.closeBtn} onPress={() => setStatusUpdateOrder(null)}>
                            <Text style={styles.closeText}>Cancel</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            {/* Rider Assignment Modal */}
            <Modal visible={!!assigningOrder} transparent animationType="slide">
                <View style={styles.modalBg}>
                    <TouchableOpacity style={{ flex: 1 }} onPress={() => setAssigningOrder(null)} />
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>Assign Rider to #{assigningOrder?.order_number}</Text>
                        <FlatList
                            data={riders}
                            keyExtractor={r => r.id}
                            renderItem={({ item }) => (
                                <TouchableOpacity style={styles.riderItem} onPress={() => assignRider(item.id)}>
                                    <Text style={styles.riderName}>{item.name}</Text>
                                    <Text style={styles.riderPhone}>{item.phone}</Text>
                                </TouchableOpacity>
                            )}
                        />
                        <TouchableOpacity style={styles.closeBtn} onPress={() => setAssigningOrder(null)}>
                            <Text style={styles.closeText}>Cancel</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f1f5f9' },
    filterRow: { flexDirection: 'row', padding: 12, backgroundColor: 'white' },
    filterChip: { padding: 8, marginRight: 8, borderRadius: 20, backgroundColor: '#e2e8f0' },
    filterActive: { backgroundColor: '#dc2626' },
    filterText: { fontSize: 12, fontWeight: 'bold', color: '#64748b' },
    filterTextActive: { color: 'white' },

    card: { backgroundColor: 'white', marginVertical: 6, borderRadius: 12, padding: 16, elevation: 2 },
    headerRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
    orderId: { fontWeight: 'bold', fontSize: 16 },
    badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
    badgeText: { color: 'white', fontSize: 10, fontWeight: 'bold' },
    customer: { fontSize: 14, color: '#334155', marginBottom: 4 },
    date: { fontSize: 12, color: '#94a3b8', marginBottom: 4 },
    amount: { fontSize: 16, fontWeight: 'bold', color: '#dc2626', marginVertical: 4 },
    actions: { flexDirection: 'row', marginTop: 12, gap: 10 },
    btn: { flex: 1, padding: 10, borderRadius: 8, alignItems: 'center' },
    btnOutline: { borderWidth: 1, borderColor: '#cbd5e1' },
    btnPrimary: { backgroundColor: '#dc2626' },
    btnTextOutline: { color: '#334155', fontWeight: 'bold' },
    btnTextPrimary: { color: 'white', fontWeight: 'bold' },

    modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
    modalContent: { backgroundColor: 'white', padding: 20, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '60%' },
    modalTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 16 },
    riderItem: { padding: 16, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
    riderName: { fontSize: 16, fontWeight: 'bold' },
    riderPhone: { color: '#64748b' },
    closeBtn: { marginTop: 16, padding: 16, alignItems: 'center', backgroundColor: '#f1f5f9', borderRadius: 12 },
    closeText: { fontWeight: 'bold', color: '#334155' },
    statusSelectItem: { flexDirection: 'row', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
    statusDot: { width: 12, height: 12, borderRadius: 6, marginRight: 12 },
    statusSelectText: { flex: 1, fontSize: 16, color: '#334155' }
});

