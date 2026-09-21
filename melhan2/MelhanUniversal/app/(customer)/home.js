import React, { useState, useEffect } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    Image, Dimensions, StatusBar, ActivityIndicator, RefreshControl
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';
import { useCart } from '../../src/context/CartContext';
import { supabase } from '../../src/lib/supabase';

const { width } = Dimensions.get('window');

const FEATURES = [
    { icon: '🥩', title: 'Farm Fresh', desc: 'Sourced directly from trusted farms' },
    { icon: '❄️', title: 'Cold Chained', desc: 'Temperature-controlled from farm to door' },
    { icon: '⚡', title: 'Fast Delivery', desc: 'Delivered fresh within 10–20 mins' },
    { icon: '✅', title: 'Quality Assured', desc: 'Inspected and certified cuts every time' },
];

const CATEGORY_IMAGES = {
    'Premium Cuts': { emoji: '🥩', color: '#fef2f2', accent: '#dc2626' },
    'Minced': { emoji: '🍖', color: '#fff7ed', accent: '#ea580c' },
    'Bone-in': { emoji: '🦴', color: '#f0fdf4', accent: '#16a34a' },
    'Regular Cuts': { emoji: '🔪', color: '#eff6ff', accent: '#2563eb' },
    'Processed': { emoji: '🥡', color: '#faf5ff', accent: '#7c3aed' },
    'Offal': { emoji: '🫀', color: '#fff1f2', accent: '#e11d48' },
    default: { emoji: '🛒', color: '#f8fafc', accent: '#475569' },
};

export default function HomePage() {
    const { user } = useAuth();
    const { cartItems } = useCart();
    const router = useRouter();

    const [categories, setCategories] = useState([]);
    const [productCount, setProductCount] = useState(0);
    const [loadingStats, setLoadingStats] = useState(true);
    const [greeting, setGreeting] = useState('');
    const [userName, setUserName] = useState('');
    const [refreshing, setRefreshing] = useState(false);

    // Time-based greeting
    useEffect(() => {
        const hour = new Date().getHours();
        if (hour < 12) setGreeting('Good Morning');
        else if (hour < 17) setGreeting('Good Afternoon');
        else setGreeting('Good Evening');
    }, []);

    const loadName = async () => {
        if (!user) return;
        try {
            const { data } = await supabase
                .from('profiles')
                .select('name')
                .eq('id', user.id)
                .single();
            if (data?.name) setUserName(data.name.split(' ')[0]);
            else setUserName(user.email?.split('@')[0] || 'there');
        } catch {
            setUserName(user.email?.split('@')[0] || 'there');
        }
    };

    const loadStats = async () => {
        try {
            const { data } = await supabase
                .from('products')
                .select('category')
                .not('category', 'is', null);

            const unique = [...new Set((data || []).map(p => p.category).filter(Boolean))];
            setCategories(unique);
            setProductCount(data?.length || 0);
        } catch (e) {
            console.error(e);
        } finally {
            setLoadingStats(false);
        }
    };

    useFocusEffect(
        useCallback(() => {
            loadName();
            loadStats();
        }, [user])
    );

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        await Promise.all([loadName(), loadStats()]);
        setRefreshing(false);
    }, [user]);

    const cartCount = cartItems?.reduce((sum, i) => sum + i.quantity, 0) || 0;

    return (
        <View style={styles.container}>
            <StatusBar barStyle="dark-content" backgroundColor="#e95353ff" />

            {/* Header */}
            <View style={styles.header}>
                <Text style={styles.welcomeName}>
                    Welcome{userName ? `, ${userName}` : ''} 👋
                </Text>
                <TouchableOpacity
                    style={styles.cartBtn}
                    onPress={() => router.push('/(customer)/cart')}
                >
                    <Ionicons name="cart-outline" size={22} color="white" />
                    {cartCount > 0 && (
                        <View style={styles.cartBadge}>
                            <Text style={styles.cartBadgeText}>{cartCount}</Text>
                        </View>
                    )}
                </TouchableOpacity>
            </View>

            <ScrollView 
                showsVerticalScrollIndicator={false} 
                contentContainerStyle={styles.scrollContent}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#dc2626"]} />}
            >

                {/* Hero Banner */}
                <View style={styles.heroBanner}>
                    <View style={styles.heroContent}>
                        <Text style={styles.heroLabel}>✨ Today's Special</Text>
                        <Text style={styles.heroTitle}>Fresh Cuts{'\n'}Just Arrived</Text>
                        <Text style={styles.heroSubtitle}>Farm-to-table quality,{'\n'}delivered to your doorstep.</Text>
                        <TouchableOpacity
                            style={styles.heroBtn}
                            onPress={() => router.push('/(customer)/products')}
                        >
                            <Text style={styles.heroBtnText}>Shop Now</Text>
                            <Ionicons name="arrow-forward" size={16} color="white" style={{ marginLeft: 6 }} />
                        </TouchableOpacity>
                    </View>
                    <Text style={styles.heroEmoji}>🥩</Text>
                </View>

                {/* Quick Stats */}
                <View style={styles.statsRow}>
                    <View style={styles.statPill}>
                        <Text style={styles.statPillValue}>
                            {loadingStats ? '...' : `${productCount}+`}
                        </Text>
                        <Text style={styles.statPillLabel}>Products</Text>
                    </View>
                    <View style={styles.statDivider} />
                    <View style={styles.statPill}>
                        <Text style={styles.statPillValue}>10-20m</Text>
                        <Text style={styles.statPillLabel}>Delivery</Text>
                    </View>
                    <View style={styles.statDivider} />
                    <View style={styles.statPill}>
                        <Text style={styles.statPillValue}>100%</Text>
                        <Text style={styles.statPillLabel}>Fresh</Text>
                    </View>
                    <View style={styles.statDivider} />
                    <View style={styles.statPill}>
                        <Text style={styles.statPillValue}>4.8★</Text>
                        <Text style={styles.statPillLabel}>Rating</Text>
                    </View>
                </View>

                {/* Shop by Category */}
                <View style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <Text style={styles.sectionTitle}>Shop by Category</Text>
                        <TouchableOpacity onPress={() => router.push('/(customer)/products')}>
                            <Text style={styles.seeAll}>See All →</Text>
                        </TouchableOpacity>
                    </View>

                    {loadingStats ? (
                        <ActivityIndicator color="#dc2626" style={{ marginVertical: 20 }} />
                    ) : (
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryScroll}>
                            {(categories.length > 0 ? categories : ['Premium Cuts', 'Minced', 'Bone-in']).map(cat => {
                                const style = CATEGORY_IMAGES[cat] || CATEGORY_IMAGES.default;
                                return (
                                    <TouchableOpacity
                                        key={cat}
                                        style={[styles.categoryCard, { backgroundColor: style.color }]}
                                        onPress={() => router.push('/(customer)/products')}
                                    >
                                        <Text style={styles.categoryEmoji}>{style.emoji}</Text>
                                        <Text style={[styles.categoryName, { color: style.accent }]} numberOfLines={2}>
                                            {cat}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </ScrollView>
                    )}
                </View>

                {/* Why Choose Us */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Why Nadeem Beef Center?</Text>
                    <View style={styles.featuresGrid}>
                        {FEATURES.map((f) => (
                            <View key={f.title} style={styles.featureCard}>
                                <Text style={styles.featureIcon}>{f.icon}</Text>
                                <Text style={styles.featureTitle}>{f.title}</Text>
                                <Text style={styles.featureDesc}>{f.desc}</Text>
                            </View>
                        ))}
                    </View>
                </View>

                {/* Quick Actions */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Quick Actions</Text>
                    <View style={styles.actionsRow}>
                        <TouchableOpacity
                            style={[styles.actionCard, { backgroundColor: '#dc2626' }]}
                            onPress={() => router.push('/(customer)/products')}
                        >
                            <Ionicons name="grid-outline" size={24} color="white" />
                            <Text style={styles.actionCardText}>Browse Products</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.actionCard, { backgroundColor: '#1e40af' }]}
                            onPress={() => router.push('/(customer)/orders')}
                        >
                            <Ionicons name="receipt-outline" size={24} color="white" />
                            <Text style={styles.actionCardText}>My Orders</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.actionCard, { backgroundColor: '#065f46' }]}
                            onPress={() => router.push('/(customer)/cart')}
                        >
                            <Ionicons name="cart-outline" size={24} color="white" />
                            <Text style={styles.actionCardText}>My Cart</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.actionCard, { backgroundColor: '#7c3aed' }]}
                            onPress={() => router.push('/(customer)/profile')}
                        >
                            <Ionicons name="person-outline" size={24} color="white" />
                            <Text style={styles.actionCardText}>Profile</Text>
                        </TouchableOpacity>
                    </View>
                </View>

                {/* Trust Banner */}
                <View style={styles.ctaBanner}>
                    <Text style={styles.ctaTitle}>🚚 Same-Day Delivery</Text>
                    <Text style={styles.ctaSubtitle}>Order before 2 PM and get your fresh cuts delivered the same day — straight from the butcher to your door.</Text>
                    <View style={styles.trustRow}>
                        <View style={styles.trustItem}>
                            <Text style={styles.trustIcon}>🥩</Text>
                            <Text style={styles.trustLabel}>100% Fresh</Text>
                        </View>
                        <View style={styles.trustItem}>
                            <Text style={styles.trustIcon}>❄️</Text>
                            <Text style={styles.trustLabel}>Cold Packed</Text>
                        </View>
                        <View style={styles.trustItem}>
                            <Text style={styles.trustIcon}>✅</Text>
                            <Text style={styles.trustLabel}>Certified</Text>
                        </View>
                    </View>
                </View>

                <View style={{ height: 20 }} />
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f8fafc' },
    scrollContent: { paddingBottom: 16 },

    // Header
    header: {
        backgroundColor: '#dc2626',
        paddingHorizontal: 20,
        paddingTop: 20,
        paddingBottom: 12,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    welcomeName: { color: 'white', fontSize: 16, fontWeight: '700' },
    cartBtn: {
        backgroundColor: 'rgba(255,255,255,0.2)',
        borderRadius: 12,
        padding: 10,
        position: 'relative',
    },
    cartBadge: {
        position: 'absolute',
        top: -4,
        right: -4,
        backgroundColor: '#fbbf24',
        width: 18,
        height: 18,
        borderRadius: 9,
        justifyContent: 'center',
        alignItems: 'center',
    },
    cartBadgeText: { color: '#0f172a', fontSize: 10, fontWeight: 'bold' },

    // Hero Banner 
    heroBanner: {
        backgroundColor: '#991b1b',
        marginHorizontal: 16,
        marginTop: 8,
        borderRadius: 20,
        padding: 24,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        shadowColor: '#dc2626',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.3,
        shadowRadius: 16,
        elevation: 8,
    },
    heroContent: { flex: 1 },
    heroLabel: { color: '#fca5a5', fontSize: 12, fontWeight: '600', marginBottom: 6 },
    heroTitle: { color: 'white', fontSize: 24, fontWeight: '800', lineHeight: 30, marginBottom: 8 },
    heroSubtitle: { color: 'rgba(255,255,255,0.7)', fontSize: 13, lineHeight: 18, marginBottom: 16 },
    heroBtn: {
        backgroundColor: 'white',
        paddingVertical: 10,
        paddingHorizontal: 18,
        borderRadius: 10,
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
    },
    heroBtnText: { color: '#dc2626', fontWeight: '700', fontSize: 14 },
    heroEmoji: { fontSize: 72, marginLeft: 8 },

    // Stats
    statsRow: {
        flexDirection: 'row',
        backgroundColor: 'white',
        marginHorizontal: 16,
        marginTop: 16,
        borderRadius: 14,
        padding: 16,
        justifyContent: 'space-around',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOpacity: 0.05,
        shadowRadius: 8,
        elevation: 2,
    },
    statPill: { alignItems: 'center' },
    statPillValue: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
    statPillLabel: { fontSize: 11, color: '#94a3b8', marginTop: 2 },
    statDivider: { width: 1, height: 32, backgroundColor: '#f1f5f9' },

    // Sections
    section: { marginHorizontal: 16, marginTop: 24 },
    sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
    sectionTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a', marginBottom: 14 },
    seeAll: { color: '#dc2626', fontWeight: '600', fontSize: 13 },

    // Category Cards
    categoryScroll: { gap: 12, paddingRight: 4 },
    categoryCard: {
        width: 100,
        height: 100,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 8,
    },
    categoryEmoji: { fontSize: 32, marginBottom: 6 },
    categoryName: { fontSize: 11, fontWeight: '700', textAlign: 'center' },

    // Features
    featuresGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
    featureCard: {
        width: (width - 48) / 2,
        backgroundColor: 'white',
        borderRadius: 14,
        padding: 16,
        shadowColor: '#000',
        shadowOpacity: 0.04,
        shadowRadius: 6,
        elevation: 1,
    },
    featureIcon: { fontSize: 28, marginBottom: 8 },
    featureTitle: { fontSize: 14, fontWeight: '700', color: '#0f172a', marginBottom: 4 },
    featureDesc: { fontSize: 12, color: '#64748b', lineHeight: 16 },

    // Quick Actions
    actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
    actionCard: {
        width: (width - 56) / 2,
        borderRadius: 14,
        padding: 16,
        alignItems: 'center',
        gap: 8,
    },
    actionCardText: { color: 'white', fontWeight: '700', fontSize: 13, textAlign: 'center' },

    // Trust Banner
    ctaBanner: {
        backgroundColor: '#0f172a',
        marginHorizontal: 16,
        marginTop: 24,
        borderRadius: 20,
        padding: 24,
        alignItems: 'center',
    },
    ctaTitle: { color: 'white', fontSize: 18, fontWeight: '800', marginBottom: 8 },
    ctaSubtitle: { color: '#94a3b8', fontSize: 13, textAlign: 'center', lineHeight: 20, marginBottom: 20 },
    trustRow: { flexDirection: 'row', justifyContent: 'space-around', width: '100%' },
    trustItem: { alignItems: 'center', gap: 4 },
    trustIcon: { fontSize: 26 },
    trustLabel: { color: '#e2e8f0', fontSize: 11, fontWeight: '600' },
    // unused legacy CTA btn kept for safety
    ctaBtn: {
        backgroundColor: '#dc2626',
        paddingVertical: 12,
        paddingHorizontal: 32,
        borderRadius: 12,
    },
    ctaBtnText: { color: 'white', fontWeight: '700', fontSize: 15 },
});
