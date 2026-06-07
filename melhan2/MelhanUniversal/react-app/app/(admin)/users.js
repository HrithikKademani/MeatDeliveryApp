import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Alert, ActivityIndicator, Modal, TextInput, ScrollView } from 'react-native';
import { supabase } from '../../../src/lib/supabase';
import { Ionicons } from '@expo/vector-icons';

export default function AdminUsers() {
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showUserModal, setShowUserModal] = useState(false);
    const [newUser, setNewUser] = useState({ name: '', email: '', phone: '', role: 'customer' });
    const [addingUser, setAddingUser] = useState(false);

    const fetchUsers = async () => {
        setLoading(true);
        try {
            const { data, error } = await supabase
                .from('profiles')
                .select('*')
                .order('created_at', { ascending: false });

            if (error) throw error;
            setUsers(data || []);
        } catch (err) {
            console.error('Fetch users error:', err);
            Alert.alert('Error', 'Failed to load users');
        } finally {
            setLoading(false);
        }
    };

    const changeRole = async (userId, newRole) => {
        try {
            const { error } = await supabase
                .from('profiles')
                .update({ role: newRole })
                .eq('id', userId);

            if (error) throw error;
            Alert.alert('Success', 'User role updated');
            fetchUsers();
        } catch (err) {
            Alert.alert('Error', 'Failed to update role');
        }
    };

    const deleteUser = async (userId, userName) => {
        Alert.alert(
            'Delete User',
            `Are you sure you want to delete "${userName || 'this user'}"?\n\nThis will permanently remove their account.`,
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            // Use the RPC function for full deletion (run fix_user_delete.sql first)
                            const { error: rpcError } = await supabase.rpc('delete_user_by_id', {
                                target_user_id: userId
                            });

                            if (rpcError) {
                                // Fallback: manually cascade-delete
                                console.warn('RPC failed, trying manual delete:', rpcError.message);
                                await supabase.from('addresses').delete().eq('user_id', userId);
                                await supabase.from('orders').delete().eq('user_id', userId);
                                const { error: profileError } = await supabase
                                    .from('profiles').delete().eq('id', userId);
                                if (profileError) throw profileError;
                            }

                            setUsers(prev => prev.filter(u => u.id !== userId));
                            Alert.alert('Deleted', `"${userName || 'User'}" has been removed.`);

                        } catch (err) {
                            console.error('Delete user error:', err);
                            Alert.alert(
                                'Delete Failed',
                                'Could not delete the user. Please run "fix_user_delete.sql" in your Supabase SQL Editor first, then try again.'
                            );
                            fetchUsers();
                        }
                    }
                }
            ]
        );
    };

    const addUser = async () => {
        if (!newUser.name || !newUser.email) {
            Alert.alert('Error', 'Name and Email are required');
            return;
        }

        setAddingUser(true);
        try {
            // Generate a temporary password for the new user
            const tempPassword = `Temp${Math.random().toString(36).slice(2)}!`;

            // Create auth user using signUp
            const { data: authData, error: authError } = await supabase.auth.signUp({
                email: newUser.email,
                password: tempPassword,
                options: {
                    data: {
                        name: newUser.name,
                        phone: newUser.phone || '',
                    }
                }
            });

            if (authError) {
                // Check if user already exists
                if (authError.message.includes('already registered')) {
                    Alert.alert('Error', 'A user with this email already exists.');
                } else {
                    throw authError;
                }
                return;
            }

            // Update the profile with the correct role
            if (authData.user) {
                const { error: profileError } = await supabase
                    .from('profiles')
                    .update({
                        role: newUser.role,
                        phone: newUser.phone || ''
                    })
                    .eq('id', authData.user.id);

                if (profileError) {
                    console.warn('Profile update error:', profileError);
                }
            }

            Alert.alert(
                'Success',
                `User added successfully!\n\nEmail: ${newUser.email}\nTemp Password: ${tempPassword}\n\nPlease share these credentials with the user.`,
                [{ text: 'OK' }]
            );

            setShowUserModal(false);
            setNewUser({ name: '', email: '', phone: '', role: 'customer' });

            // Refresh user list
            setTimeout(() => fetchUsers(), 1000);

        } catch (err) {
            console.error('Add user error:', err);
            Alert.alert('Error', err.message || 'Failed to add user');
        } finally {
            setAddingUser(false);
        }
    };

    useEffect(() => {
        fetchUsers();
    }, []);

    const renderUser = ({ item }) => (
        <View style={styles.card}>
            <View style={styles.row}>
                <View style={[styles.avatar, { backgroundColor: item.role === 'admin' ? '#fecaca' : '#e2e8f0' }]}>
                    <Text style={styles.avatarText}>{item.name?.[0]?.toUpperCase() || 'U'}</Text>
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={styles.name}>{item.name || 'Unknown'}</Text>
                    <Text style={styles.phone}>{item.phone}</Text>
                    <Text style={styles.email}>{item.email || 'No Email'}</Text>
                </View>
                <TouchableOpacity onPress={() => deleteUser(item.id, item.name)} style={styles.deleteBtn}>
                    <Ionicons name="trash-outline" size={20} color="#ef4444" />
                </TouchableOpacity>
            </View>

            <View style={styles.roleContainer}>
                <Text style={styles.roleLabel}>Role:</Text>
                <View style={styles.roleButtons}>
                    {['customer', 'delivery_boy', 'admin'].map(r => (
                        <TouchableOpacity
                            key={r}
                            style={[
                                styles.roleChip,
                                item.role === r && styles.roleActive,
                                item.role === r && { backgroundColor: r === 'admin' ? '#dc2626' : (r === 'delivery_boy' ? '#3b82f6' : '#64748b') }
                            ]}
                            onPress={() => item.role !== r && changeRole(item.id, r)}
                        >
                            <Text style={[styles.roleText, item.role === r && { color: 'white' }]}>
                                {r.replace('_', ' ').toUpperCase()}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>
            </View>
        </View>
    );

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.title}>All Users</Text>
                <TouchableOpacity style={styles.addBtn} onPress={() => setShowUserModal(true)}>
                    <Ionicons name="person-add" size={20} color="white" />
                    <Text style={styles.addBtnText}>Add User</Text>
                </TouchableOpacity>
            </View>

            {loading ? <ActivityIndicator size="large" style={{ marginTop: 20 }} /> : (
                <FlatList
                    data={users}
                    keyExtractor={u => u.id}
                    renderItem={renderUser}
                    contentContainerStyle={{ padding: 16 }}
                />
            )}

            <Modal visible={showUserModal} animationType="slide" transparent>
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Add New User</Text>
                            <TouchableOpacity onPress={() => setShowUserModal(false)}>
                                <Ionicons name="close" size={24} />
                            </TouchableOpacity>
                        </View>

                        <ScrollView>
                            <Text style={styles.label}>Full Name*</Text>
                            <TextInput
                                style={styles.input}
                                value={newUser.name}
                                onChangeText={t => setNewUser({ ...newUser, name: t })}
                                placeholder="John Doe"
                            />

                            <Text style={styles.label}>Email Address*</Text>
                            <TextInput
                                style={styles.input}
                                value={newUser.email}
                                onChangeText={t => setNewUser({ ...newUser, email: t })}
                                placeholder="john@example.com"
                                keyboardType="email-address"
                                autoCapitalize="none"
                            />

                            <Text style={styles.label}>Phone Number</Text>
                            <TextInput
                                style={styles.input}
                                value={newUser.phone}
                                onChangeText={t => setNewUser({ ...newUser, phone: t })}
                                placeholder="+91..."
                                keyboardType="phone-pad"
                            />

                            <Text style={styles.label}>Role</Text>
                            <View style={styles.modalRoleRow}>
                                {['customer', 'delivery_boy', 'admin'].map(r => (
                                    <TouchableOpacity
                                        key={r}
                                        style={[styles.modalRoleChip, newUser.role === r && styles.modalRoleActive]}
                                        onPress={() => setNewUser({ ...newUser, role: r })}
                                    >
                                        <Text style={[styles.modalRoleText, newUser.role === r && { color: 'white' }]}>
                                            {r.replace('_', ' ')}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </View>

                            <TouchableOpacity
                                style={styles.submitBtn}
                                onPress={addUser}
                                disabled={addingUser}
                            >
                                <Text style={styles.submitText}>{addingUser ? 'Adding...' : 'Create User'}</Text>
                            </TouchableOpacity>
                        </ScrollView>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f8fafc' },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, backgroundColor: 'white' },
    title: { fontSize: 20, fontWeight: 'bold' },
    addBtn: { flexDirection: 'row', backgroundColor: '#dc2626', padding: 10, borderRadius: 8, alignItems: 'center' },
    addBtnText: { color: 'white', fontWeight: 'bold', marginLeft: 6 },

    card: { backgroundColor: 'white', padding: 16, borderRadius: 12, marginBottom: 10, elevation: 1 },
    row: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
    avatar: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
    avatarText: { fontWeight: 'bold', fontSize: 18, color: '#475569' },
    name: { fontWeight: 'bold', fontSize: 16, color: '#1e293b' },
    phone: { color: '#64748b', fontSize: 14 },
    email: { color: '#94a3b8', fontSize: 12 },
    deleteBtn: { padding: 8 },

    roleContainer: { flexDirection: 'row', alignItems: 'center', marginTop: 8, borderTopWidth: 1, borderTopColor: '#f1f5f9', paddingTop: 8 },
    roleLabel: { marginRight: 8, fontWeight: 'bold', color: '#64748b', fontSize: 12 },
    roleButtons: { flexDirection: 'row', gap: 6 },
    roleChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#e2e8f0' },
    roleActive: { borderWidth: 0 },
    roleText: { fontSize: 10, fontWeight: 'bold', color: '#64748b' },

    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
    modalContent: { backgroundColor: 'white', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, height: '80%' },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
    modalTitle: { fontSize: 20, fontWeight: 'bold' },
    label: { color: '#64748b', fontWeight: 'bold', marginBottom: 8, marginTop: 12 },
    input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, padding: 12, fontSize: 16 },
    modalRoleRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
    modalRoleChip: { padding: 10, borderRadius: 8, borderWidth: 1, borderColor: '#cbd5e1' },
    modalRoleActive: { backgroundColor: '#dc2626', borderColor: '#dc2626' },
    modalRoleText: { fontWeight: 'bold', color: '#64748b' },
    submitBtn: { backgroundColor: '#dc2626', padding: 16, borderRadius: 12, marginTop: 32, alignItems: 'center' },
    submitText: { color: 'white', fontWeight: 'bold', fontSize: 16 }
});

