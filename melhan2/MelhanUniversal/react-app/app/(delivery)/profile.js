import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView, Alert, ActivityIndicator } from 'react-native';
import { supabase } from '../../../src/lib/supabase';
import { useAuth } from '../../../src/context/AuthContext';
import { Ionicons } from '@expo/vector-icons';

export default function DeliveryProfile() {
    const { user, refreshUser, logout } = useAuth();
    const [name, setName] = useState(user?.name || '');
    const [phone, setPhone] = useState(user?.phone || '');
    const [updating, setUpdating] = useState(false);

    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [changingPassword, setChangingPassword] = useState(false);

    const handleUpdateProfile = async () => {
        if (!name || !phone) {
            Alert.alert("Error", "Name and Phone are required");
            return;
        }

        setUpdating(true);
        try {
            const { error } = await supabase
                .from('profiles')
                .update({ name, phone })
                .eq('id', user.id);

            if (error) throw error;
            await refreshUser();
            Alert.alert("Success", "Profile updated successfully!");
        } catch (err) {
            Alert.alert("Error", "Failed to update profile");
            console.error(err);
        } finally {
            setUpdating(false);
        }
    };

    const handleChangePassword = async () => {
        if (!newPassword || newPassword.length < 6) {
            Alert.alert("Error", "Password must be at least 6 characters");
            return;
        }
        if (newPassword !== confirmPassword) {
            Alert.alert("Error", "Passwords do not match");
            return;
        }

        setChangingPassword(true);
        try {
            const { error } = await supabase.auth.updateUser({
                password: newPassword
            });

            if (error) throw error;
            Alert.alert("Success", "Password changed successfully!");
            setCurrentPassword('');
            setNewPassword('');
            setConfirmPassword('');
        } catch (err) {
            Alert.alert("Error", "Failed to change password");
            console.error(err);
        } finally {
            setChangingPassword(false);
        }
    };

    return (
        <ScrollView style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.headerTitle}>Delivery Profile</Text>
            </View>

            {/* Profile Info */}
            <View style={styles.section}>
                <Text style={styles.sectionTitle}>Profile Information</Text>
                <View style={styles.inputGroup}>
                    <Text style={styles.label}>Full Name</Text>
                    <TextInput
                        style={styles.input}
                        value={name}
                        onChangeText={setName}
                        placeholder="Your Name"
                    />
                </View>
                <View style={styles.inputGroup}>
                    <Text style={styles.label}>Phone Number</Text>
                    <TextInput
                        style={styles.input}
                        value={phone}
                        onChangeText={setPhone}
                        placeholder="Phone"
                        keyboardType="phone-pad"
                    />
                </View>
                <TouchableOpacity
                    style={styles.updateBtn}
                    onPress={handleUpdateProfile}
                    disabled={updating}
                >
                    {updating ? <ActivityIndicator color="white" /> : <Text style={styles.btnText}>Update Profile</Text>}
                </TouchableOpacity>
            </View>

            {/* Change Password */}
            <View style={styles.section}>
                <Text style={styles.sectionTitle}>Security</Text>
                <View style={styles.inputGroup}>
                    <Text style={styles.label}>New Password</Text>
                    <TextInput
                        style={styles.input}
                        value={newPassword}
                        onChangeText={setNewPassword}
                        placeholder="••••••••"
                        secureTextEntry
                    />
                </View>
                <View style={styles.inputGroup}>
                    <Text style={styles.label}>Confirm New Password</Text>
                    <TextInput
                        style={styles.input}
                        value={confirmPassword}
                        onChangeText={setConfirmPassword}
                        placeholder="••••••••"
                        secureTextEntry
                    />
                </View>
                <TouchableOpacity
                    style={[styles.updateBtn, { backgroundColor: '#64748b' }]}
                    onPress={handleChangePassword}
                    disabled={changingPassword}
                >
                    {changingPassword ? <ActivityIndicator color="white" /> : <Text style={styles.btnText}>Change Password</Text>}
                </TouchableOpacity>
            </View>

            {/* Logout */}
            <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
                <Ionicons name="log-out-outline" size={20} color="#ef4444" />
                <Text style={styles.logoutText}>Log Out</Text>
            </TouchableOpacity>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f8fafc' },
    header: { padding: 24, backgroundColor: 'white', borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
    headerTitle: { fontSize: 24, fontWeight: '800', color: '#0f172a' },
    section: { padding: 20, backgroundColor: 'white', marginTop: 12 },
    sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#1e293b', marginBottom: 16 },
    inputGroup: { marginBottom: 16 },
    label: { fontSize: 13, color: '#64748b', marginBottom: 6 },
    input: { height: 48, backgroundColor: '#f8fafc', borderRadius: 12, paddingHorizontal: 16, borderWeight: 1, borderColor: '#e2e8f0' },
    updateBtn: { height: 48, backgroundColor: '#22c55e', borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginTop: 8 },
    btnText: { color: 'white', fontWeight: 'bold' },
    logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 20, marginTop: 24, gap: 8 },
    logoutText: { color: '#ef4444', fontWeight: 'bold' }
});
