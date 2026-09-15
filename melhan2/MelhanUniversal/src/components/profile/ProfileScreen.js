import React, { useState, useEffect, useCallback } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    ActivityIndicator, Alert, SafeAreaView, Linking, Platform
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import ProfileCard from './ProfileCard';
import EditProfileModal from './EditProfileModal';
import ChangePasswordModal from './ChangePasswordModal';
import PerformanceOverview from './PerformanceOverview';

const ProfileScreen = ({ user, logout, role }) => {
    const { refreshProfile } = useAuth();
    const [loading, setLoading] = useState(true);
    const [profile, setProfile] = useState(null);
    const [deliveryStats, setDeliveryStats] = useState(null);
    const [showEditModal, setShowEditModal] = useState(false);
    const [showPasswordModal, setShowPasswordModal] = useState(false);
    const [saving, setSaving] = useState(false);

    const fetchData = useCallback(async () => {
        if (!user?.id) return;
        setLoading(true);
        try {
            // 1. Fetch Profile — select only needed fields for speed
            const t0 = Date.now();
            const { data, error } = await supabase
                .from('profiles')
                .select('id, name, email, phone, role, created_at')
                .eq('id', user.id)
                .maybeSingle();
            console.log(`[Profile] fetch took ${Date.now() - t0}ms`);

            if (error) throw error;

            // Fallback to auth user metadata if DB row missing/empty
            const resolvedProfile = data
                ? {
                    ...data,
                    name:  data.name  || user.name  || user.user_metadata?.full_name || '',
                    phone: data.phone || user.phone || user.user_metadata?.phone    || '',
                    email: data.email || user.email || '',
                }
                : {
                    id:    user.id,
                    name:  user.name  || user.user_metadata?.full_name || '',
                    phone: user.phone || user.user_metadata?.phone     || '',
                    email: user.email || '',
                    role:  user.role  || 'customer',
                };
            setProfile(resolvedProfile);


            // 2. If Delivery Boy, fetch stats
            if (role === 'delivery') {
                const { count: totalOrders } = await supabase
                    .from('orders')
                    .select('*', { count: 'exact', head: true })
                    .eq('delivery_boy_id', user.id)
                    .eq('order_status', 'delivered');

                const today = new Date();
                today.setHours(0, 0, 0, 0);

                const { count: todayOrders } = await supabase
                    .from('orders')
                    .select('*', { count: 'exact', head: true })
                    .eq('delivery_boy_id', user.id)
                    .eq('order_status', 'delivered')
                    .gte('created_at', today.toISOString());

                // Mock earnings and rating as they might not be in schema yet
                setDeliveryStats({
                    totalOrders: totalOrders || 0,
                    todayOrders: todayOrders || 0,
                    earnings: (totalOrders || 0) * 50, // Mock 50 per order
                    rating: '4.8'
                });
            }
        } catch (error) {
            console.error('Profile fetch error:', error);
            // Alert.alert('Error', 'Failed to load profile data');
        } finally {
            setLoading(false);
        }
    }, [user, role]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const handleUpdateProfile = async (updatedData) => {
        setSaving(true);
        try {
            const { error } = await supabase
                .from('profiles')
                .update({
                    name:  updatedData.name,
                    phone: updatedData.phone,
                })
                .eq('id', user.id);

            if (error) throw error;

            Alert.alert('Success', 'Profile updated successfully');
            // Refresh local display AND sync AuthContext cache so role/name is consistent
            fetchData();
            refreshProfile();
        } catch (error) {
            Alert.alert('Error', error.message || 'Failed to update profile');
        } finally {
            setSaving(false);
        }
    };

    const handleCall = (phone) => {
        if (!phone) return;
        const url = Platform.OS === 'android' ? `tel:${phone}` : `telprompt:${phone}`;
        Linking.canOpenURL(url).then(supported => {
            if (supported) {
                Linking.openURL(url);
            } else {
                Alert.alert('Error', 'Phone dialer not supported on this device');
            }
        });
    };

    if (loading) {
        return (
            <View style={styles.center}>
                <ActivityIndicator size="large" color="#dc2626" />
                <Text style={styles.loadingText}>Loading Profile...</Text>
            </View>
        );
    }

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.headerTitle}>Account Settings</Text>
            </View>

            <ScrollView contentContainerStyle={styles.scrollContent}>
                <ProfileCard profile={profile} role={role} />

                {role === 'delivery' && (
                    <PerformanceOverview stats={deliveryStats} />
                )}

                <View style={styles.actionSection}>
                    <Text style={styles.sectionTitle}>Account Actions</Text>

                    <TouchableOpacity
                        style={styles.actionBtn}
                        onPress={() => setShowEditModal(true)}
                    >
                        <View style={styles.actionIcon}>
                            <Ionicons name="person-outline" size={20} color="#2563eb" />
                        </View>
                        <Text style={styles.actionBtnText}>Edit Profile</Text>
                        <Ionicons name="chevron-forward" size={18} color="#94a3b8" />
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={styles.actionBtn}
                        onPress={() => setShowPasswordModal(true)}
                    >
                        <View style={[styles.actionIcon, { backgroundColor: '#fef3c7' }]}>
                            <Ionicons name="lock-closed-outline" size={20} color="#d97706" />
                        </View>
                        <Text style={styles.actionBtnText}>Change Password</Text>
                        <Ionicons name="chevron-forward" size={18} color="#94a3b8" />
                    </TouchableOpacity>



                </View>

                <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
                    <Ionicons name="log-out-outline" size={20} color="white" />
                    <Text style={styles.logoutBtnText}>Logout</Text>
                </TouchableOpacity>

                <Text style={styles.versionText}>App Version 1.0.4 • NBC Premium Beef</Text>
            </ScrollView>

            <EditProfileModal
                visible={showEditModal}
                onClose={() => setShowEditModal(false)}
                profile={profile}
                onSave={handleUpdateProfile}
            />

            <ChangePasswordModal
                visible={showPasswordModal}
                onClose={() => setShowPasswordModal(false)}
            />
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f8fafc',
    },
    center: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    loadingText: {
        marginTop: 12,
        color: '#64748b',
        fontWeight: 'bold',
    },
    header: {
        backgroundColor: 'white',
        padding: 20,
        borderBottomWidth: 1,
        borderBottomColor: '#f1f5f9',
    },
    headerTitle: {
        fontSize: 22,
        fontWeight: 'bold',
        color: '#0f172a',
    },
    scrollContent: {
        padding: 16,
        paddingBottom: 40,
    },
    actionSection: {
        backgroundColor: 'white',
        borderRadius: 16,
        padding: 16,
        marginBottom: 24,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#64748b',
        marginBottom: 16,
        textTransform: 'uppercase',
        letterSpacing: 1,
    },
    actionBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: '#f1f5f9',
    },
    actionIcon: {
        width: 36,
        height: 36,
        borderRadius: 10,
        backgroundColor: '#dbeafe',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    actionBtnText: {
        flex: 1,
        fontSize: 16,
        color: '#334155',
        fontWeight: '500',
    },
    logoutBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#dc2626',
        padding: 16,
        borderRadius: 12,
        gap: 8,
    },
    logoutBtnText: {
        color: 'white',
        fontWeight: 'bold',
        fontSize: 16,
    },
    versionText: {
        textAlign: 'center',
        color: '#94a3b8',
        fontSize: 12,
        marginTop: 24,
    }
});

export default ProfileScreen;
