import React, { useState, useEffect, useCallback } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    TextInput, ActivityIndicator, Alert, Modal, Dimensions, Platform
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useAuth } from '../../../src/context/AuthContext';
import { supabase } from '../../../src/lib/supabase';

const { width, height } = Dimensions.get('window');

// Pincode API Helper
const fetchCityState = async (pincode) => {
    try {
        const response = await fetch(`https://api.postalpincode.in/pincode/${pincode}`);
        const data = await response.json();
        if (data && data[0] && data[0].PostOffice && data[0].PostOffice.length > 0) {
            const { District, State } = data[0].PostOffice[0];
            return { city: District, state: State };
        }
    } catch (error) {
        console.error('Pincode fetch error:', error);
    }
    return null;
};

export default function ProfilePage() {
    const { user, logout } = useAuth();
    const router = useRouter();

    const [activeTab, setActiveTab] = useState('overview');
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState({ total_orders: 0, total_spent: 0, reward_points: 0, member_level: 'New', recent_orders: [] });

    // Edit Profile State
    const [editData, setEditData] = useState({ name: '', phone: '' });
    const [updating, setUpdating] = useState(false);

    // Address State
    const [addresses, setAddresses] = useState([]);
    const [loadingAddresses, setLoadingAddresses] = useState(false);
    const [showAddressModal, setShowAddressModal] = useState(false);
    const [addressForm, setAddressForm] = useState({
        full_address: '', landmark: '', pincode: '', city: '', state: '', is_default: false
    });
    const [editingAddressId, setEditingAddressId] = useState(null);
    const [addressProcessing, setAddressProcessing] = useState(false);

    // Initial Fetch
    const fetchProfileData = useCallback(async () => {
        if (!user) return;
        setLoading(true);
        try {
            // 1. Fetch Profile from DB — use maybeSingle() so 0 rows returns null, not an error
            const { data: profileData } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', user.id)
                .maybeSingle();

            // 2. Fetch Orders for stats
            const { data: orders } = await supabase
                .from('orders')
                .select('*')
                .eq('user_id', user.id)
                .order('created_at', { ascending: false });

            const orderList = orders || [];
            const totalOrders = orderList.length;
            const totalSpent = orderList.reduce((sum, o) => sum + (parseFloat(o.final_amount) || 0), 0);
            const recentOrders = orderList.slice(0, 3);

            let level = 'New';
            if (totalOrders > 5) level = 'Regular';
            if (totalOrders > 20) level = 'VIP';

            // Merge: DB profile takes priority, fall back to auth user data, then local user object
            const mergedProfile = {
                ...user,                           // base: auth user (has id, email)
                ...(profileData || {}),            // overlay: DB profile data
                // Guarantee name is never empty — try multiple sources
                name: profileData?.name
                    || user?.name
                    || user?.user_metadata?.full_name
                    || user?.user_metadata?.name
                    || user?.email?.split('@')[0]
                    || 'User',
                // Guarantee phone is never empty
                phone: profileData?.phone
                    || user?.phone
                    || user?.user_metadata?.phone
                    || '',
                email: profileData?.email || user?.email || '',
            };

            setProfile(mergedProfile);
            setStats({
                total_orders: totalOrders,
                total_spent: totalSpent,
                reward_points: Math.floor(totalSpent / 100),
                member_level: level,
                recent_orders: recentOrders,
            });
            setEditData({ name: mergedProfile.name, phone: mergedProfile.phone });

            // If profile exists but name is missing, auto-fill it from auth metadata
            if (profileData && !profileData.name && mergedProfile.name !== 'User') {
                supabase.from('profiles').update({ name: mergedProfile.name, phone: mergedProfile.phone })
                    .eq('id', user.id).then(({ error }) => {
                        if (error) console.warn('Auto-fill profile name error:', error.message);
                    });
            }

        } catch (error) {
            console.error('Fetch profile error:', error);
            // Final fallback — show what we have from auth context
            const fallbackName = user?.name || user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'User';
            setProfile({ ...user, name: fallbackName, phone: user?.phone || '' });
            setEditData({ name: fallbackName, phone: user?.phone || '' });
        } finally {
            setLoading(false);
        }
    }, [user]);

    const fetchAddresses = useCallback(async () => {
        if (!user) return;
        setLoadingAddresses(true);
        try {
            const { data, error } = await supabase
                .from('addresses')
                .select('*')
                .eq('user_id', user.id)
                .order('is_default', { ascending: false })
                .order('created_at', { ascending: false });

            if (error) throw error;
            setAddresses(data || []);
        } catch (err) {
            console.error('Fetch addresses error:', err);
        } finally {
            setLoadingAddresses(false);
        }
    }, [user]);

    useFocusEffect(
        useCallback(() => {
            fetchProfileData();
        }, [fetchProfileData])
    );

    useEffect(() => {
        if (activeTab === 'addresses') fetchAddresses();
    }, [activeTab, fetchAddresses]);


    // Handlers
    const handleLogout = () => {
        console.log('[ProfilePage] User clicked logout');
        logout();
    };

    const handleUpdateProfile = async () => {
        setUpdating(true);
        try {
            const { error } = await supabase
                .from('profiles')
                .update({ name: editData.name, phone: editData.phone })
                .eq('id', user.id);

            if (error) throw error;

            Alert.alert('Success', 'Profile updated successfully!');
            fetchProfileData(); // Refresh
        } catch (error) {
            Alert.alert('Error', 'Failed to update profile');
        } finally {
            setUpdating(false);
        }
    };

    // Address Handlers
    const handlePincodeChange = async (text) => {
        setAddressForm(prev => ({ ...prev, pincode: text }));
        if (text.length === 6) {
            const result = await fetchCityState(text);
            if (result) {
                setAddressForm(prev => ({ ...prev, city: result.city, state: result.state }));
            }
        }
    };

    const openAddressModal = (addr = null) => {
        if (addr) {
            setEditingAddressId(addr.id);
            setAddressForm({
                full_address: addr.full_address,
                landmark: addr.landmark || '',
                pincode: addr.pincode,
                city: addr.city,
                state: addr.state,
                is_default: addr.is_default
            });
        } else {
            setEditingAddressId(null);
            setAddressForm({
                full_address: '', landmark: '', pincode: '', city: '', state: '', is_default: false
            });
        }
        setShowAddressModal(true);
    };

    const saveAddress = async () => {
        if (!addressForm.full_address || !addressForm.pincode) {
            Alert.alert('Error', 'Address and Pincode are required');
            return;
        }
        setAddressProcessing(true);
        try {
            if (addressForm.is_default) {
                // Reset other defaults
                await supabase.from('addresses').update({ is_default: false }).eq('user_id', user.id);
            }

            const payload = {
                user_id: user.id,
                ...addressForm
            };

            let error;
            if (editingAddressId) {
                const { error: upError } = await supabase
                    .from('addresses')
                    .update(payload)
                    .eq('id', editingAddressId);
                error = upError;
            } else {
                const { error: inError } = await supabase
                    .from('addresses')
                    .insert(payload);
                error = inError;
            }

            if (error) throw error;

            setShowAddressModal(false);
            fetchAddresses();
        } catch (err) {
            Alert.alert('Error', 'Failed to save address');
            console.error(err);
        } finally {
            setAddressProcessing(false);
        }
    };

    const deleteAddress = async (id) => {
        Alert.alert('Delete Address', 'Are you sure?', [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Delete',
                style: 'destructive',
                onPress: async () => {
                    try {
                        const { error } = await supabase.from('addresses').delete().eq('id', id);
                        if (error) throw error;
                        fetchAddresses();
                    } catch (err) {
                        Alert.alert('Error', 'Failed to delete');
                    }
                }
            }
        ]);
    };

    const setDefaultAddress = async (id) => {
        try {
            await supabase.from('addresses').update({ is_default: false }).eq('user_id', user.id);
            await supabase.from('addresses').update({ is_default: true }).eq('id', id);
            fetchAddresses();
        } catch (err) {
            Alert.alert('Error', 'Failed to set default');
        }
    };


    if (loading) {
        return <View style={styles.center}><ActivityIndicator size="large" color="#dc2626" /></View>;
    }

    return (
        <View style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <View>
                    <Text style={styles.headerTitle}>My Profile</Text>
                    <Text style={styles.headerSubtitle}>Manage your account</Text>
                </View>
                <TouchableOpacity onPress={handleLogout} style={styles.logoutBtnHeader}>
                    <Text style={styles.logoutText}>🚪 Logout</Text>
                </TouchableOpacity>
            </View>

            {/* Profile Card */}
            <View style={styles.userCard}>
                <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{(profile?.name || 'U').charAt(0).toUpperCase()}</Text>
                </View>
                <View>
                    <Text style={styles.userName}>{profile?.name || 'User'}</Text>
                    <Text style={styles.userEmail}>{profile?.email}</Text>
                    <Text style={styles.userRole}>{profile?.role || 'Customer'}</Text>
                </View>
            </View>

            {/* Tabs */}
            <View style={styles.tabsContainer}>
                {['overview', 'edit', 'addresses'].map(tab => (
                    <TouchableOpacity
                        key={tab}
                        style={[styles.tab, activeTab === tab && styles.activeTab]}
                        onPress={() => setActiveTab(tab)}
                    >
                        <Text style={[styles.tabText, activeTab === tab && styles.activeTabText]}>
                            {tab.charAt(0).toUpperCase() + tab.slice(1)}
                        </Text>
                    </TouchableOpacity>
                ))}
            </View>

            <ScrollView style={styles.content}>
                {/* OVERVIEW TAB */}
                {activeTab === 'overview' && (
                    <View style={styles.overviewSection}>
                        <View style={styles.statsGrid}>
                            <View style={styles.statCard}>
                                <Text style={styles.statIcon}>📦</Text>
                                <Text style={styles.statValue}>{stats.total_orders}</Text>
                                <Text style={styles.statLabel}>Orders</Text>
                            </View>
                            <View style={styles.statCard}>
                                <Text style={styles.statIcon}>💰</Text>
                                <Text style={styles.statValue}>₹{stats.total_spent.toFixed(0)}</Text>
                                <Text style={styles.statLabel}>Spent</Text>
                            </View>
                            <View style={styles.statCard}>
                                <Text style={styles.statIcon}>⭐</Text>
                                <Text style={styles.statValue}>{stats.member_level}</Text>
                                <Text style={styles.statLabel}>Level</Text>
                            </View>
                            <View style={styles.statCard}>
                                <Text style={styles.statIcon}>🎁</Text>
                                <Text style={styles.statValue}>{stats.reward_points}</Text>
                                <Text style={styles.statLabel}>Points</Text>
                            </View>
                        </View>

                        <Text style={styles.sectionTitle}>Recent Orders</Text>
                        {stats.recent_orders.length === 0 ? (
                            <Text style={styles.emptyText}>No recent orders</Text>
                        ) : (
                            stats.recent_orders.map(order => (
                                <View key={order.id} style={styles.orderCard}>
                                    <View style={styles.orderHeader}>
                                        <Text style={styles.orderNumber}>{order.order_number}</Text>
                                        <Text style={styles.orderDate}>{new Date(order.created_at).toLocaleDateString()}</Text>
                                    </View>
                                    <View style={styles.orderFooter}>
                                        <Text style={styles.orderAmount}>₹{order.final_amount}</Text>
                                        <Text style={[styles.orderStatus, { color: order.status === 'delivered' ? 'green' : 'orange' }]}>
                                            {order.status?.toUpperCase()}
                                        </Text>
                                    </View>
                                </View>
                            ))
                        )}
                    </View>
                )}

                {/* EDIT TAB */}
                {activeTab === 'edit' && (
                    <View style={styles.formSection}>
                        <Text style={styles.label}>Full Name</Text>
                        <TextInput
                            style={styles.input}
                            value={editData.name}
                            onChangeText={t => setEditData({ ...editData, name: t })}
                        />

                        <Text style={styles.label}>Phone Number</Text>
                        <TextInput
                            style={styles.input}
                            value={editData.phone}
                            onChangeText={t => setEditData({ ...editData, phone: t })}
                            keyboardType="phone-pad"
                        />

                        <Text style={styles.label}>Email (Cannot be changed)</Text>
                        <TextInput
                            style={[styles.input, styles.disabledInput]}
                            value={profile?.email}
                            editable={false}
                        />

                        <TouchableOpacity
                            style={styles.primaryBtn}
                            onPress={handleUpdateProfile}
                            disabled={updating}
                        >
                            {updating ? <ActivityIndicator color="white" /> : <Text style={styles.primaryBtnText}>Save Changes</Text>}
                        </TouchableOpacity>
                    </View>
                )}

                {/* ADDRESSES TAB */}
                {activeTab === 'addresses' && (
                    <View style={styles.addressSection}>
                        {loadingAddresses ? (
                            <ActivityIndicator color="#dc2626" />
                        ) : (
                            <>
                                {addresses.map(addr => (
                                    <View key={addr.id} style={[styles.addressCard, addr.is_default && styles.defaultAddressCard]}>
                                        <View style={styles.addressHeader}>
                                            <Text style={styles.addressType}>{addr.is_default ? 'Default Address' : 'Address'}</Text>
                                            {addr.is_default && <Text style={styles.defaultBadge}>Default</Text>}
                                        </View>
                                        <Text style={styles.addressText}>{addr.full_address}</Text>
                                        <Text style={styles.addressSubText}>
                                            {[addr.landmark, addr.city, addr.pincode].filter(Boolean).join(', ')}
                                        </Text>
                                        <View style={styles.addressActions}>
                                            {!addr.is_default && (
                                                <TouchableOpacity onPress={() => setDefaultAddress(addr.id)}>
                                                    <Text style={styles.actionText}>Set Default</Text>
                                                </TouchableOpacity>
                                            )}
                                            <TouchableOpacity onPress={() => openAddressModal(addr)}>
                                                <Text style={styles.actionText}>Edit</Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity onPress={() => deleteAddress(addr.id)}>
                                                <Text style={[styles.actionText, styles.deleteText]}>Delete</Text>
                                            </TouchableOpacity>
                                        </View>
                                    </View>
                                ))}
                                <TouchableOpacity style={styles.addAddressBtn} onPress={() => openAddressModal()}>
                                    <Text style={styles.addAddressText}>+ Add New Address</Text>
                                </TouchableOpacity>
                            </>
                        )}
                    </View>
                )}
            </ScrollView>

            {/* Address Modal */}
            <Modal visible={showAddressModal} animationType="slide" transparent>
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>{editingAddressId ? 'Edit Address' : 'Add New Address'}</Text>

                        <ScrollView contentContainerStyle={styles.modalForm}>
                            <Text style={styles.label}>Full Address</Text>
                            <TextInput
                                style={[styles.input, { height: 80 }]}
                                multiline
                                value={addressForm.full_address}
                                onChangeText={t => setAddressForm({ ...addressForm, full_address: t })}
                            />

                            <Text style={styles.label}>Pincode</Text>
                            <TextInput
                                style={styles.input}
                                value={addressForm.pincode}
                                onChangeText={handlePincodeChange}
                                keyboardType="numeric"
                                maxLength={6}
                            />

                            <Text style={styles.label}>City</Text>
                            <TextInput
                                style={styles.input}
                                value={addressForm.city}
                                onChangeText={t => setAddressForm({ ...addressForm, city: t })}
                            />

                            <Text style={styles.label}>State</Text>
                            <TextInput
                                style={styles.input}
                                value={addressForm.state}
                                onChangeText={t => setAddressForm({ ...addressForm, state: t })}
                            />
                            <Text style={styles.label}>Landmark</Text>
                            <TextInput
                                style={styles.input}
                                value={addressForm.landmark}
                                onChangeText={t => setAddressForm({ ...addressForm, landmark: t })}
                            />

                            <TouchableOpacity
                                style={styles.checkboxRow}
                                onPress={() => setAddressForm(prev => ({ ...prev, is_default: !prev.is_default }))}
                            >
                                <View style={[styles.checkbox, addressForm.is_default && styles.checked]}>
                                    {addressForm.is_default && <Text style={styles.checkMark}>✓</Text>}
                                </View>
                                <Text style={styles.checkboxLabel}>Set as default address</Text>
                            </TouchableOpacity>

                        </ScrollView>

                        <View style={styles.modalActions}>
                            <TouchableOpacity style={styles.modalBtnCancel} onPress={() => setShowAddressModal(false)}>
                                <Text style={styles.modalBtnTextCancel}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.modalBtnSave} onPress={saveAddress} disabled={addressProcessing}>
                                {addressProcessing ? <ActivityIndicator color="white" /> : <Text style={styles.modalBtnTextSave}>Save</Text>}
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f8fafc' },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    header: {
        padding: 20, backgroundColor: 'white', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
        borderBottomWidth: 1, borderBottomColor: '#e2e8f0'
    },
    headerTitle: { fontSize: 24, fontWeight: 'bold', color: '#0f172a' },
    headerSubtitle: { color: '#64748b' },
    logoutBtnHeader: { padding: 8, backgroundColor: '#fee2e2', borderRadius: 8 },
    logoutText: { color: '#dc2626', fontWeight: 'bold', fontSize: 12 },

    userCard: { flexDirection: 'row', alignItems: 'center', padding: 20, backgroundColor: 'white', marginBottom: 12 },
    avatar: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#dc2626', justifyContent: 'center', alignItems: 'center', marginRight: 16 },
    avatarText: { color: 'white', fontSize: 24, fontWeight: 'bold' },
    userName: { fontSize: 18, fontWeight: 'bold', color: '#0f172a' },
    userEmail: { color: '#64748b' },
    userRole: { fontSize: 12, color: '#dc2626', fontWeight: '600', marginTop: 4 },

    tabsContainer: { flexDirection: 'row', backgroundColor: 'white', paddingHorizontal: 16 },
    tab: { paddingVertical: 12, marginRight: 24, borderBottomWidth: 2, borderBottomColor: 'transparent' },
    activeTab: { borderBottomColor: '#dc2626' },
    tabText: { color: '#64748b', fontWeight: '500' },
    activeTabText: { color: '#dc2626', fontWeight: '700' },

    content: { flex: 1, padding: 16 },

    // Overview
    statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 24 },
    statCard: {
        width: (width - 44) / 2, backgroundColor: 'white', padding: 16, borderRadius: 12,
        alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.05, elevation: 1
    },
    statIcon: { fontSize: 24, marginBottom: 8 },
    statValue: { fontSize: 18, fontWeight: 'bold', color: '#0f172a' },
    statLabel: { color: '#64748b', fontSize: 12 },

    sectionTitle: { fontSize: 18, fontWeight: '700', marginBottom: 12, color: '#0f172a' },
    emptyText: { color: '#94a3b8', fontStyle: 'italic' },
    orderCard: { backgroundColor: 'white', padding: 16, borderRadius: 12, marginBottom: 12 },
    orderHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
    orderNumber: { fontWeight: '700', color: '#0f172a' },
    orderDate: { color: '#64748b', fontSize: 12 },
    orderFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    orderAmount: { fontWeight: '700', color: '#dc2626' },
    orderStatus: { fontSize: 12, fontWeight: '600' },

    // Forms
    formSection: { backgroundColor: 'white', padding: 20, borderRadius: 12 },
    label: { fontSize: 14, fontWeight: '500', color: '#475569', marginBottom: 6 },
    input: {
        borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, padding: 12, marginBottom: 16,
        backgroundColor: '#fff', color: '#0f172a'
    },
    disabledInput: { backgroundColor: '#f1f5f9', color: '#94a3b8' },
    primaryBtn: { backgroundColor: '#dc2626', padding: 16, borderRadius: 12, alignItems: 'center' },
    primaryBtnText: { color: 'white', fontWeight: 'bold' },

    // Addresses
    addressSection: { gap: 12 },
    addressCard: { backgroundColor: 'white', padding: 16, borderRadius: 12, borderLeftWidth: 4, borderLeftColor: '#cbd5e1' },
    defaultAddressCard: { borderLeftColor: '#16a34a' },
    addressHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
    addressType: { fontWeight: '700', color: '#0f172a' },
    defaultBadge: { fontSize: 10, backgroundColor: '#dcfce7', color: '#166534', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
    addressText: { color: '#334155', marginBottom: 4 },
    addressSubText: { color: '#64748b', fontSize: 12, marginBottom: 12 },
    addressActions: { flexDirection: 'row', gap: 16 },
    actionText: { color: '#475569', fontWeight: '600', fontSize: 12 },
    deleteText: { color: '#dc2626' },
    addAddressBtn: { borderWidth: 1, borderColor: '#cbd5e1', padding: 16, borderRadius: 12, alignItems: 'center', borderStyle: 'dashed' },
    addAddressText: { color: '#475569', fontWeight: '600' },

    // Modal
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
    modalContent: { backgroundColor: 'white', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, maxHeight: height * 0.8 },
    modalTitle: { fontSize: 20, fontWeight: 'bold', marginBottom: 20, color: '#0f172a' },
    modalForm: { paddingBottom: 20 },
    checkboxRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
    checkbox: { width: 20, height: 20, borderWidth: 2, borderColor: '#cbd5e1', borderRadius: 4, marginRight: 8, justifyContent: 'center', alignItems: 'center' },
    checked: { backgroundColor: '#dc2626', borderColor: '#dc2626' },
    checkMark: { color: 'white', fontSize: 12, fontWeight: 'bold' },
    checkboxLabel: { color: '#475569' },
    modalActions: { flexDirection: 'row', gap: 12 },
    modalBtnCancel: { flex: 1, padding: 16, backgroundColor: '#f1f5f9', borderRadius: 12, alignItems: 'center' },
    modalBtnSave: { flex: 1, padding: 16, backgroundColor: '#dc2626', borderRadius: 12, alignItems: 'center' },
    modalBtnTextCancel: { fontWeight: '600', color: '#475569' },
    modalBtnTextSave: { fontWeight: '600', color: 'white' },
});
