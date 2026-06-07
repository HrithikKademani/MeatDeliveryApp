import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, KeyboardAvoidingView, Platform, SafeAreaView, ScrollView, Image } from 'react-native';
import { useAuth } from '../../src/context/AuthContext';
import { Link, useRouter } from 'expo-router';

// API Base URL
const API_BASE = 'http://10.0.2.2:5000/api';
import { supabase } from '../../src/lib/supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function Register() {
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        password: '',
        phone: ''
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    const { login } = useAuth(); // Use login from context
    const router = useRouter();

    const handleRegister = async () => {
        // Basic Validation
        if (!formData.name || !formData.email || !formData.password || !formData.phone) {
            setError('Please fill in all fields');
            return;
        }
        if (formData.password.length < 6) {
            setError('Password must be at least 6 characters');
            return;
        }

        setLoading(true);
        setError('');
        setSuccess('');

        try {
            // Step 1: Create the auth user with metadata so the DB trigger
            //         can insert a profile row with name/phone/role.
            const { data, error: signUpError } = await supabase.auth.signUp({
                email: formData.email,
                password: formData.password,
                options: {
                    data: {
                        full_name: formData.name,
                        name: formData.name,
                        phone: formData.phone,
                        role: 'customer',
                    }
                }
            });

            if (signUpError) throw signUpError;
            if (!data.user) throw new Error('Registration failed. Please try again.');

            // Step 2: ✅ UPSERT the profile SYNCHRONOUSLY (no setTimeout, no fire-and-forget).
            //         This runs before onAuthStateChange fires buildFullUser, so the DB
            //         row is GUARANTEED to be committed when the profile screen loads.
            //         Using upsert (ON CONFLICT id DO UPDATE) makes this safe whether or
            //         not the DB trigger already created the row.
            const { error: profileError } = await supabase
                .from('profiles')
                .upsert(
                    {
                        id: data.user.id,
                        email: formData.email,
                        name: formData.name,
                        phone: formData.phone,
                        role: 'customer',
                    },
                    { onConflict: 'id' }
                );

            if (profileError) {
                // Non-fatal: the trigger may already have created the row.
                // Log a warning but don't block the user.
                console.warn('[Register] Profile upsert warning:', profileError.message);
            }

            setSuccess('Account created! Logging you in...');

            // Step 3: onAuthStateChange fires SIGNED_IN automatically.
            //         buildFullUser will now find a fully-populated profile row.
            //         RouterGuard handles navigation — no manual router.push() needed.

        } catch (err) {
            console.log('[Register] Error:', err);
            setError(err.message || 'Registration failed. Please try again.');
            setLoading(false);
        }
        // Don't set loading false on success — page will unmount on redirect.
    };


    return (
        <SafeAreaView style={styles.authPage}>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={styles.keyboardView}
            >
                <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
                    <View style={styles.authContainer}>
                        <View style={styles.authHeader}>
                            <View style={styles.logoRing}>
                                <Image
                                    source={require('../../logo.jpeg')}
                                    style={styles.logoImg}
                                    resizeMode="contain"
                                />
                            </View>
                            <Text style={styles.title}>Create Account</Text>
                            <Text style={styles.subtitle}>Join NBC Premium Beef today</Text>
                        </View>

                        {error ? (
                            <View style={styles.errorMessage}>
                                <Text style={styles.errorText}>⚠️ {error}</Text>
                            </View>
                        ) : null}

                        {success ? (
                            <View style={styles.successMessage}>
                                <Text style={styles.successText}>🎉 {success}</Text>
                            </View>
                        ) : null}

                        <View style={styles.authForm}>
                            <View style={styles.formGroup}>
                                <Text style={styles.formLabel}>Full Name</Text>
                                <TextInput
                                    style={styles.formInput}
                                    placeholder="Enter your full name"
                                    placeholderTextColor="#64748b"
                                    value={formData.name}
                                    onChangeText={(text) => setFormData({ ...formData, name: text })}
                                />
                            </View>

                            <View style={styles.formGroup}>
                                <Text style={styles.formLabel}>Email Address</Text>
                                <TextInput
                                    style={styles.formInput}
                                    placeholder="Enter your email"
                                    placeholderTextColor="#64748b"
                                    value={formData.email}
                                    onChangeText={(text) => setFormData({ ...formData, email: text })}
                                    autoCapitalize="none"
                                    keyboardType="email-address"
                                />
                            </View>

                            <View style={styles.formGroup}>
                                <Text style={styles.formLabel}>Phone Number</Text>
                                <TextInput
                                    style={styles.formInput}
                                    placeholder="Enter your phone number"
                                    placeholderTextColor="#64748b"
                                    value={formData.phone}
                                    onChangeText={(text) => setFormData({ ...formData, phone: text })}
                                    keyboardType="phone-pad"
                                />
                            </View>

                            <View style={styles.formGroup}>
                                <Text style={styles.formLabel}>Password</Text>
                                <TextInput
                                    style={styles.formInput}
                                    placeholder="Create a password"
                                    placeholderTextColor="#64748b"
                                    value={formData.password}
                                    onChangeText={(text) => setFormData({ ...formData, password: text })}
                                    secureTextEntry
                                />
                                <Text style={styles.formHint}>Minimum 6 characters</Text>
                            </View>

                            <TouchableOpacity
                                style={[styles.btnPrimary, loading && styles.btnDisabled]}
                                onPress={handleRegister}
                                disabled={loading}
                            >
                                {loading ? (
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                        <ActivityIndicator size="small" color="#fff" />
                                        <Text style={styles.btnText}>Creating Account...</Text>
                                    </View>
                                ) : (
                                    <Text style={styles.btnText}>Create Account</Text>
                                )}
                            </TouchableOpacity>
                        </View>

                        <View style={styles.authLinkContainer}>
                            <Text style={styles.authLinkText}>Already have an account? </Text>
                            <Link href="/(auth)/login" asChild>
                                <TouchableOpacity>
                                    <Text style={styles.linkHighlight}>Sign in here</Text>
                                </TouchableOpacity>
                            </Link>
                        </View>
                    </View>

                    {/* Member Benefits - Included to match Web UI "Auth Side" content but stacked for mobile */}
                    <View style={styles.demoSection}>
                        <Text style={styles.demoTitle}>Member Benefits</Text>
                        <View style={styles.benefitItem}>
                            <Text style={styles.benefitIcon}>🎁</Text>
                            <View>
                                <Text style={styles.benefitTitle}>Welcome Offer</Text>
                                <Text style={styles.benefitDesc}>Get 10% off on your first order</Text>
                            </View>
                        </View>
                        <View style={styles.benefitItem}>
                            <Text style={styles.benefitIcon}>🚚</Text>
                            <View>
                                <Text style={styles.benefitTitle}>Free Delivery</Text>
                                <Text style={styles.benefitDesc}>On orders above ₹500</Text>
                            </View>
                        </View>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

// Styles matching App.css tokens exactly
const styles = StyleSheet.create({
    authPage: {
        flex: 1,
        backgroundColor: '#f8fafc', // var(--light)
    },
    keyboardView: {
        flex: 1,
    },
    scrollContent: {
        padding: 20,
        justifyContent: 'center',
        minHeight: '100%',
    },
    authContainer: {
        backgroundColor: 'white',
        borderRadius: 12, // var(--radius)
        paddingVertical: 36, // 2.25rem
        paddingHorizontal: 24, // reduced for mobile width
        shadowColor: '#172658',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.08,
        shadowRadius: 30,
        elevation: 10,
        marginBottom: 24,
    },
    authHeader: {
        alignItems: 'center',
        marginBottom: 24,
    },
    logoRing: {
        width: 110,
        height: 110,
        borderRadius: 55,
        borderWidth: 3,
        borderColor: '#7c0a02',
        overflow: 'hidden',
        backgroundColor: '#fff',
        marginBottom: 16,
        shadowColor: '#7c0a02',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 8,
    },
    logoImg: {
        width: 110,
        height: 110,
    },
    title: {
        fontSize: 32, // 2rem
        fontWeight: '700',
        color: '#0f172a', // var(--dark)
        marginBottom: 8,
    },
    subtitle: {
        fontSize: 16, // 1rem
        color: '#64748b', // var(--gray)
        textAlign: 'center',
    },
    errorMessage: {
        backgroundColor: '#fee2e2',
        padding: 16,
        borderRadius: 12,
        marginBottom: 24,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#fecaca',
    },
    errorText: {
        color: '#dc2626',
        fontSize: 14,
        marginLeft: 8,
        flex: 1,
    },
    successMessage: {
        backgroundColor: '#d1fae5', // var(--success-light approx)
        padding: 16,
        borderRadius: 12,
        marginBottom: 24,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#a7f3d0',
    },
    successText: {
        color: '#059669', // var(--success)
        fontSize: 14,
        marginLeft: 8,
        flex: 1,
    },
    authForm: {
        gap: 16,
        marginBottom: 20
    },
    formGroup: {
        gap: 8,
        marginBottom: 16,
    },
    formLabel: {
        fontSize: 15,
        fontWeight: '500',
        color: '#0f172a',
    },
    formInput: {
        borderWidth: 1,
        borderColor: 'rgba(34, 50, 100, 0.08)',
        borderRadius: 10,
        paddingVertical: 14,
        paddingHorizontal: 16,
        fontSize: 16,
        color: '#0f172a',
        backgroundColor: '#f7fbff',
    },
    formHint: {
        fontSize: 12,
        color: '#64748b',
        marginTop: 4,
    },
    btnPrimary: {
        backgroundColor: '#dc2626',
        paddingVertical: 16,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 8,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 6,
        elevation: 4,
    },
    btnDisabled: {
        opacity: 0.6,
    },
    btnText: {
        color: 'white',
        fontWeight: '600',
        fontSize: 16,
    },
    authLinkContainer: {
        flexDirection: 'row',
        justifyContent: 'center',
        marginTop: 24,
    },
    authLinkText: {
        color: '#64748b',
        fontSize: 14,
    },
    linkHighlight: {
        color: '#dc2626',
        fontWeight: '600',
        fontSize: 14,
    },
    // Demo Section (Member Benefits)
    demoSection: {
        padding: 16,
        backgroundColor: '#f1f5f9', // slightly darker than bg
        borderRadius: 12,
        marginBottom: 20,
    },
    demoTitle: {
        fontSize: 14,
        fontWeight: '600',
        color: '#475569',
        marginBottom: 16,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    benefitItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
        marginBottom: 16,
        backgroundColor: 'white',
        padding: 12,
        borderRadius: 8,
    },
    benefitIcon: {
        fontSize: 24,
    },
    benefitTitle: {
        fontWeight: '600',
        color: '#0f172a',
        marginBottom: 2,
    },
    benefitDesc: {
        fontSize: 13,
        color: '#64748b',
    }
});
