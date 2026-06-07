import React, { useState, useRef } from 'react';
import {
    View, Text, TextInput, TouchableOpacity, StyleSheet,
    ActivityIndicator, KeyboardAvoidingView, Platform,
    SafeAreaView, Image, StatusBar, Animated, Dimensions
} from 'react-native';
import { useAuth } from '../../../src/context/AuthContext';
import { Link } from 'expo-router';
import { supabase } from '../../../src/lib/supabase';

const { width, height } = Dimensions.get('window');

export default function Login() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const emailFocus = useRef(new Animated.Value(0)).current;
    const passFocus = useRef(new Animated.Value(0)).current;

    const { login } = useAuth();

    const handleLogin = async () => {
        setError('');
        if (!email || !password) {
            setError('Please enter both email and password');
            return;
        }
        setLoading(true);
        try {
            // Just sign in — onAuthStateChange in AuthContext handles navigation
            const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
            if (signInError) throw signInError;
            // ✅ Do NOT call login() here — the listener fires automatically
        } catch (err) {
            setError(err.message || 'Invalid email or password');
            setLoading(false); // only stop loading on error; success redirects away
        }
    };

    const animateIn = (anim) => Animated.timing(anim, { toValue: 1, duration: 200, useNativeDriver: false }).start();
    const animateOut = (anim) => Animated.timing(anim, { toValue: 0, duration: 200, useNativeDriver: false }).start();

    const emailBorder = emailFocus.interpolate({ inputRange: [0, 1], outputRange: ['rgba(255,255,255,0.1)', '#dc2626'] });
    const passBorder = passFocus.interpolate({ inputRange: [0, 1], outputRange: ['rgba(255,255,255,0.1)', '#dc2626'] });

    return (
        <SafeAreaView style={styles.root}>
            <StatusBar barStyle="light-content" backgroundColor="#1a0000" />

            {/* Background layers */}
            <View style={styles.bg} />
            <View style={styles.bgCircle1} />
            <View style={styles.bgCircle2} />

            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={styles.kav}
            >
                <View style={styles.scrollContent}>

                    {/* Logo section */}
                    <View style={styles.logoSection}>
                        <View style={styles.logoGlow} />
                        <View style={styles.logoRing}>
                            <Image
                                source={require('../../../logo.jpeg')}
                                style={styles.logoImg}
                                resizeMode="contain"
                            />
                        </View>
                        <Text style={styles.brand}>NBC</Text>
                        <Text style={styles.brandSub}>Premium Beef Delivery</Text>
                    </View>

                    {/* Card */}
                    <View style={styles.card}>
                        <Text style={styles.cardTitle}>Welcome Back</Text>
                        <Text style={styles.cardSubtitle}>Sign in to your account</Text>

                        {/* Error */}
                        {!!error && (
                            <View style={styles.errorBox}>
                                <Text style={styles.errorIcon}>⚠</Text>
                                <Text style={styles.errorText}>{error}</Text>
                            </View>
                        )}

                        {/* Email */}
                        <View style={styles.fieldGroup}>
                            <Text style={styles.fieldLabel}>EMAIL ADDRESS</Text>
                            <Animated.View style={[styles.inputWrapper, { borderColor: emailBorder }]}>
                                <Text style={styles.inputIcon}>✉</Text>
                                <TextInput
                                    style={styles.input}
                                    placeholder="Enter your email"
                                    placeholderTextColor="rgba(255,255,255,0.3)"
                                    value={email}
                                    onChangeText={setEmail}
                                    autoCapitalize="none"
                                    keyboardType="email-address"
                                    onFocus={() => animateIn(emailFocus)}
                                    onBlur={() => animateOut(emailFocus)}
                                />
                            </Animated.View>
                        </View>

                        {/* Password */}
                        <View style={styles.fieldGroup}>
                            <Text style={styles.fieldLabel}>PASSWORD</Text>
                            <Animated.View style={[styles.inputWrapper, { borderColor: passBorder }]}>
                                <Text style={styles.inputIcon}>🔒</Text>
                                <TextInput
                                    style={styles.input}
                                    placeholder="Enter your password"
                                    placeholderTextColor="rgba(255,255,255,0.3)"
                                    value={password}
                                    onChangeText={setPassword}
                                    secureTextEntry={!showPassword}
                                    onFocus={() => animateIn(passFocus)}
                                    onBlur={() => animateOut(passFocus)}
                                />
                                <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                                    <Text style={styles.eyeIcon}>{showPassword ? '🙈' : '👁'}</Text>
                                </TouchableOpacity>
                            </Animated.View>
                        </View>

                        {/* Sign In Button */}
                        <TouchableOpacity
                            style={[styles.signInBtn, loading && styles.signInBtnDisabled]}
                            onPress={handleLogin}
                            disabled={loading}
                            activeOpacity={0.85}
                        >
                            {loading ? (
                                <ActivityIndicator color="#fff" size="small" />
                            ) : (
                                <Text style={styles.signInText}>SIGN IN</Text>
                            )}
                        </TouchableOpacity>

                        {/* Divider */}
                        <View style={styles.dividerRow}>
                            <View style={styles.dividerLine} />
                            <Text style={styles.dividerText}>New to NBC?</Text>
                            <View style={styles.dividerLine} />
                        </View>

                        {/* Register link */}
                        <Link href="/(auth)/register" asChild>
                            <TouchableOpacity style={styles.registerBtn}>
                                <Text style={styles.registerText}>Create an Account</Text>
                            </TouchableOpacity>
                        </Link>
                    </View>

                    <Text style={styles.footer}>Fresh • Halal • Premium Quality</Text>
                </View>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const LOGO = Math.min(width * 0.28, 120);

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: '#1a0000' },
    bg: { ...StyleSheet.absoluteFillObject, backgroundColor: '#1a0000' },
    bgCircle1: {
        position: 'absolute', top: -height * 0.15, right: -width * 0.3,
        width: width * 0.9, height: width * 0.9, borderRadius: width * 0.45,
        backgroundColor: '#7c0a02', opacity: 0.35,
    },
    bgCircle2: {
        position: 'absolute', bottom: -height * 0.1, left: -width * 0.3,
        width: width * 0.8, height: width * 0.8, borderRadius: width * 0.4,
        backgroundColor: '#991b1b', opacity: 0.2,
    },
    kav: { flex: 1 },
    scrollContent: {
        flex: 1, justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 32,
    },
    // Logo
    logoSection: { alignItems: 'center', marginBottom: 28 },
    logoGlow: {
        position: 'absolute', top: -10,
        width: LOGO + 50, height: LOGO + 50, borderRadius: (LOGO + 50) / 2,
        backgroundColor: '#dc2626', opacity: 0.15,
    },
    logoRing: {
        width: LOGO, height: LOGO, borderRadius: LOGO / 2,
        borderWidth: 3, borderColor: '#fbbf24',
        overflow: 'hidden', backgroundColor: '#fff',
        shadowColor: '#dc2626', shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.5, shadowRadius: 16, elevation: 16,
    },
    logoImg: { width: LOGO, height: LOGO },
    brand: {
        fontSize: 36, fontWeight: '900', color: '#fff', letterSpacing: 6,
        marginTop: 12, textShadowColor: '#dc2626',
        textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 12,
    },
    brandSub: {
        fontSize: 12, color: 'rgba(255,255,255,0.5)', letterSpacing: 3,
        textTransform: 'uppercase', marginTop: 2,
    },
    // Card
    card: {
        backgroundColor: 'rgba(255,255,255,0.06)',
        borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
        borderRadius: 20, padding: 24,
    },
    cardTitle: { fontSize: 22, fontWeight: '700', color: '#fff', marginBottom: 4 },
    cardSubtitle: { fontSize: 13, color: 'rgba(255,255,255,0.4)', marginBottom: 20 },
    // Error
    errorBox: {
        flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(220,38,38,0.15)',
        borderWidth: 1, borderColor: 'rgba(220,38,38,0.4)',
        borderRadius: 10, padding: 12, marginBottom: 16, gap: 8,
    },
    errorIcon: { color: '#f87171', fontSize: 14 },
    errorText: { color: '#fca5a5', fontSize: 13, flex: 1 },
    // Fields
    fieldGroup: { marginBottom: 16 },
    fieldLabel: {
        fontSize: 10, fontWeight: '700', color: 'rgba(255,255,255,0.35)',
        letterSpacing: 2, marginBottom: 8,
    },
    inputWrapper: {
        flexDirection: 'row', alignItems: 'center',
        backgroundColor: 'rgba(255,255,255,0.07)',
        borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, height: 52,
    },
    inputIcon: { fontSize: 14, marginRight: 10 },
    input: { flex: 1, color: '#fff', fontSize: 15 },
    eyeIcon: { fontSize: 16, paddingLeft: 8 },
    // Button
    signInBtn: {
        backgroundColor: '#dc2626', borderRadius: 12, height: 52,
        alignItems: 'center', justifyContent: 'center', marginTop: 8,
        shadowColor: '#dc2626', shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.5, shadowRadius: 12, elevation: 8,
    },
    signInBtnDisabled: { opacity: 0.6 },
    signInText: { color: '#fff', fontWeight: '800', fontSize: 15, letterSpacing: 2 },
    // Divider
    dividerRow: {
        flexDirection: 'row', alignItems: 'center', marginVertical: 20, gap: 12,
    },
    dividerLine: { flex: 1, height: 1, backgroundColor: 'rgba(255,255,255,0.1)' },
    dividerText: { color: 'rgba(255,255,255,0.3)', fontSize: 12 },
    // Register
    registerBtn: {
        borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
        borderRadius: 12, height: 52, alignItems: 'center', justifyContent: 'center',
    },
    registerText: { color: 'rgba(255,255,255,0.7)', fontWeight: '600', fontSize: 14 },
    // Footer
    footer: {
        textAlign: 'center', color: 'rgba(255,255,255,0.2)',
        fontSize: 11, letterSpacing: 2, marginTop: 24,
    },
});
