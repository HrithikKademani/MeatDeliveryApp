import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, KeyboardAvoidingView, Platform, SafeAreaView, Image } from 'react-native';
import { useAuth } from '../../src/context/AuthContext';
import { Link, useRouter } from 'expo-router';
import { supabase } from '../../src/lib/supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';

// API Base URL - Localhost for Android Emulator
const API_BASE = 'http://10.0.2.2:5000/api';

export default function Login() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const { login } = useAuth();
    const router = useRouter();

    const handleLogin = async () => {
        setError('');
        if (!email || !password) {
            setError('Please enter both email and password');
            return;
        }

        setLoading(true);
        const t0 = Date.now();
        try {
            const { data, error: signInError } = await supabase.auth.signInWithPassword({
                email,
                password,
            });
            console.log(`[Login] signInWithPassword took ${Date.now() - t0}ms`);

            if (signInError) throw signInError;

            // ✅ Do NOT construct a user with a hardcoded role here.
            // onAuthStateChange SIGNED_IN fires automatically, fetches the real
            // role from the profiles table, and triggers the layout redirect.
            // login() is a no-op fallback kept for API compatibility.
            if (data.user) {
                login({ id: data.user.id, email: data.user.email, user_metadata: data.user.user_metadata });
            }

        } catch (err) {
            console.log('[Login] Error:', err);
            setError(err.message || 'Invalid email or password');
            setLoading(false);
        }
        // Don't reset loading on success — onAuthStateChange will redirect and unmount this screen
    };


    return (
        <SafeAreaView style={styles.authPage}>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={styles.keyboardView}
            >
                <View style={styles.authContainer}>
                    <View style={styles.authHeader}>
                        <View style={styles.logoRing}>
                            <Image
                                source={require('../../logo.jpeg')}
                                style={styles.logoImg}
                                resizeMode="contain"
                            />
                        </View>
                        <Text style={styles.title}>Welcome Back</Text>
                        <Text style={styles.subtitle}>NBC Premium Beef Delivery</Text>
                    </View>

                    {error ? (
                        <View style={styles.errorMessage}>
                            <Text style={styles.errorText}>⚠️ {error}</Text>
                        </View>
                    ) : null}

                    <View style={styles.authForm}>
                        <View style={styles.formGroup}>
                            <Text style={styles.formLabel}>Email Address</Text>
                            <TextInput
                                style={styles.formInput}
                                placeholder="Enter your email"
                                placeholderTextColor="#64748b"
                                value={email}
                                onChangeText={setEmail}
                                autoCapitalize="none"
                                keyboardType="email-address"
                            />
                        </View>

                        <View style={styles.formGroup}>
                            <Text style={styles.formLabel}>Password</Text>
                            <TextInput
                                style={styles.formInput}
                                placeholder="Enter your password"
                                placeholderTextColor="#64748b"
                                value={password}
                                onChangeText={setPassword}
                                secureTextEntry
                            />
                        </View>

                        <TouchableOpacity
                            style={[styles.btnPrimary, loading && styles.btnDisabled]}
                            onPress={handleLogin}
                            disabled={loading}
                        >
                            {loading ? (
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                    <ActivityIndicator size="small" color="#fff" />
                                    <Text style={styles.btnText}>Signing in...</Text>
                                </View>
                            ) : (
                                <Text style={styles.btnText}>Sign In</Text>
                            )}
                        </TouchableOpacity>
                    </View>

                    <View style={styles.authLinkContainer}>
                        <Text style={styles.authLinkText}>Don't have an account? </Text>
                        <Link href="/(auth)/register" asChild>
                            <TouchableOpacity>
                                <Text style={styles.linkHighlight}>Create one here</Text>
                            </TouchableOpacity>
                        </Link>
                    </View>
                </View>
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
        justifyContent: 'center',
        padding: 20,
    },
    authContainer: {
        backgroundColor: 'white',
        borderRadius: 12, // var(--radius)
        paddingVertical: 36, // 2.25rem
        paddingHorizontal: 24, // 2rem - adjusted for mobile width safety
        // box-shadow: 0 10px 30px rgba(23, 38, 88, 0.08);
        shadowColor: '#172658',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.08,
        shadowRadius: 30,
        elevation: 10,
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
        padding: 16, // 1rem
        borderRadius: 12, // var(--radius)
        marginBottom: 24, // 1.5rem
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#fecaca',
    },
    errorText: {
        color: '#dc2626', // var(--danger)
        fontSize: 14,
        marginLeft: 8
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
        fontWeight: '500', // CSS says 500
        color: '#0f172a', // var(--dark)
    },
    formInput: {
        borderWidth: 1,
        borderColor: 'rgba(34, 50, 100, 0.08)', // Exact CSS token
        borderRadius: 10, // 10px
        paddingVertical: 14, // 0.875rem ~ 14px
        paddingHorizontal: 16, // 1rem
        fontSize: 16,
        color: '#0f172a',
        backgroundColor: '#f7fbff', // Exact CSS token
    },
    btnPrimary: {
        backgroundColor: '#dc2626', // var(--primary)
        paddingVertical: 16, // 1rem
        borderRadius: 12, // var(--radius)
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
        fontSize: 16, // 1rem
    },
    authLinkContainer: {
        flexDirection: 'row',
        justifyContent: 'center',
        marginTop: 24,
    },
    authLinkText: {
        color: '#64748b', // var(--gray)
        fontSize: 14,
    },
    linkHighlight: {
        color: '#dc2626', // var(--primary)
        fontWeight: '600',
        fontSize: 14,
    }
});
