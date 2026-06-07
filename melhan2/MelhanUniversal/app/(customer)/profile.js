import React, { useState } from 'react';
import { View, StyleSheet, TouchableOpacity, Text, ScrollView, ActivityIndicator, Alert, Modal, TextInput } from 'react-native';
import { useAuth } from '../../src/context/AuthContext';
import ProfileScreen from '../../src/components/profile/ProfileScreen';
import { supabase } from '../../src/lib/supabase';

export default function ProfilePage() {
    const { user, logout } = useAuth();
    const [activeTab, setActiveTab] = useState('profile'); // profile or addresses

    return (
        <View style={styles.container}>
            {/* Tab Switched Header */}
            <View style={styles.tabHeader}>
                <TouchableOpacity
                    style={[styles.tab, activeTab === 'profile' && styles.activeTab]}
                    onPress={() => setActiveTab('profile')}
                >
                    <Text style={[styles.tabText, activeTab === 'profile' && styles.activeTabText]}>Profile</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.tab, activeTab === 'addresses' && styles.activeTab]}
                    onPress={() => setActiveTab('addresses')}
                >
                    <Text style={[styles.tabText, activeTab === 'addresses' && styles.activeTabText]}>Addresses</Text>
                </TouchableOpacity>
            </View>

            {activeTab === 'profile' ? (
                <ProfileScreen user={user} logout={logout} role="customer" />
            ) : (
                <AddressManagement user={user} />
            )}
        </View>
    );
}

// Separate Address Management Component for Customer
function AddressManagement({ user }) {
    const [addresses, setAddresses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [form, setForm] = useState({ full_address: '', landmark: '', pincode: '', city: '', state: '', is_default: false });
    const [editingId, setEditingId] = useState(null);

    const fetchAddresses = React.useCallback(async () => {
        setLoading(true);
        try {
            const { data, error } = await supabase
                .from('addresses')
                .select('*')
                .eq('user_id', user.id)
                .order('is_default', { ascending: false });
            if (error) throw error;
            setAddresses(data || []);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    }, [user]);

    React.useEffect(() => {
        fetchAddresses();
    }, [fetchAddresses]);

    const handleSave = async () => {
        if (!form.full_address || !form.pincode) {
            Alert.alert('Error', 'Address and Pincode are required');
            return;
        }
        try {
            if (form.is_default) {
                await supabase.from('addresses').update({ is_default: false }).eq('user_id', user.id);
            }
            const payload = { ...form, user_id: user.id };
            let error;
            if (editingId) {
                const { error: e } = await supabase.from('addresses').update(payload).eq('id', editingId);
                error = e;
            } else {
                const { error: e } = await supabase.from('addresses').insert(payload);
                error = e;
            }
            if (error) throw error;
            setShowModal(false);
            fetchAddresses();
        } catch (err) {
            Alert.alert('Error', 'Failed to save address');
        }
    };

    const deleteAddress = (id) => {
        Alert.alert('Delete', 'Are you sure?', [
            { text: 'Cancel' },
            {
                text: 'Delete', style: 'destructive', onPress: async () => {
                    await supabase.from('addresses').delete().eq('id', id);
                    fetchAddresses();
                }
            }
        ]);
    };

    if (loading) return <ActivityIndicator style={{ marginTop: 50 }} color="#dc2626" />;

    return (
        <ScrollView style={styles.addressList}>
            {addresses.map(addr => (
                <View key={addr.id} style={styles.addressCard}>
                    <View style={styles.addressInfo}>
                        <Text style={styles.addressMain}>{addr.full_address}</Text>
                        <Text style={styles.addressSub}>{addr.city}, {addr.state} - {addr.pincode}</Text>
                        {addr.is_default && <View style={styles.defaultBadge}><Text style={styles.defaultBadgeText}>Default</Text></View>}
                    </View>
                    <View style={styles.addressActions}>
                        <TouchableOpacity onPress={() => { setEditingId(addr.id); setForm(addr); setShowModal(true); }}>
                            <Text style={styles.actionText}>Edit</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => deleteAddress(addr.id)}>
                            <Text style={[styles.actionText, { color: '#dc2626' }]}>Delete</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            ))}
            <TouchableOpacity style={styles.addBtn} onPress={() => { setEditingId(null); setForm({ full_address: '', landmark: '', pincode: '', city: '', state: '', is_default: false }); setShowModal(true); }}>
                <Text style={styles.addBtnText}>+ Add New Address</Text>
            </TouchableOpacity>

            <Modal visible={showModal} animationType="slide" transparent>
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>{editingId ? 'Edit Address' : 'New Address'}</Text>
                        <TextInput style={styles.input} placeholder="Full Address" value={form.full_address} onChangeText={t => setForm({ ...form, full_address: t })} multiline />
                        <TextInput style={styles.input} placeholder="Landmark" value={form.landmark} onChangeText={t => setForm({ ...form, landmark: t })} />
                        <TextInput style={styles.input} placeholder="Pincode" value={form.pincode} onChangeText={t => setForm({ ...form, pincode: t })} keyboardType="numeric" />
                        <TextInput style={styles.input} placeholder="City" value={form.city} onChangeText={t => setForm({ ...form, city: t })} />
                        <TextInput style={styles.input} placeholder="State" value={form.state} onChangeText={t => setForm({ ...form, state: t })} />

                        <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                            <Text style={styles.saveBtnText}>Save Address</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowModal(false)}>
                            <Text style={styles.cancelBtnText}>Cancel</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f8fafc' },
    tabHeader: { flexDirection: 'row', backgroundColor: 'white', paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
    tab: { paddingVertical: 14, marginRight: 24, borderBottomWidth: 2, borderBottomColor: 'transparent' },
    activeTab: { borderBottomColor: '#dc2626' },
    tabText: { color: '#64748b', fontWeight: 'bold' },
    activeTabText: { color: '#dc2626' },
    addressList: { padding: 16 },
    addressCard: { backgroundColor: 'white', padding: 16, borderRadius: 12, marginBottom: 12, elevation: 1 },
    addressMain: { fontWeight: 'bold', fontSize: 16, color: '#0f172a' },
    addressSub: { color: '#64748b', fontSize: 13, marginTop: 4 },
    addressActions: { flexDirection: 'row', gap: 16, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#f1f5f9' },
    actionText: { fontWeight: 'bold', color: '#2563eb', fontSize: 13 },
    addBtn: { borderDash: [5, 5], borderWidth: 1, borderColor: '#cbd5e1', padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 8 },
    addBtnText: { color: '#64748b', fontWeight: 'bold' },
    defaultBadge: { alignSelf: 'flex-start', backgroundColor: '#dcfce7', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4, marginTop: 6 },
    defaultBadgeText: { color: '#166534', fontSize: 10, fontWeight: 'bold' },
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
    modalContent: { backgroundColor: 'white', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24 },
    modalTitle: { fontSize: 20, fontWeight: 'bold', marginBottom: 20 },
    input: { backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, padding: 12, marginBottom: 12 },
    saveBtn: { backgroundColor: '#dc2626', padding: 16, borderRadius: 12, alignItems: 'center', marginBottom: 12 },
    saveBtnText: { color: 'white', fontWeight: 'bold' },
    cancelBtn: { padding: 16, alignItems: 'center' },
    cancelBtnText: { color: '#64748b', fontWeight: 'bold' }
});
