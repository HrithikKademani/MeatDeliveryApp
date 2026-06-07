import React, { useEffect, useRef } from 'react';
import {
    View, Text, StyleSheet, Image, Animated, Dimensions, StatusBar
} from 'react-native';

const { width, height } = Dimensions.get('window');

export default function AppSplashScreen({ onFinish }) {
    const logoScale = useRef(new Animated.Value(0.3)).current;
    const logoOpacity = useRef(new Animated.Value(0)).current;
    const ringScale1 = useRef(new Animated.Value(0.6)).current;
    const ringScale2 = useRef(new Animated.Value(0.4)).current;
    const ringOpacity1 = useRef(new Animated.Value(0)).current;
    const ringOpacity2 = useRef(new Animated.Value(0)).current;
    const titleOpacity = useRef(new Animated.Value(0)).current;
    const titleY = useRef(new Animated.Value(30)).current;
    const taglineOpacity = useRef(new Animated.Value(0)).current;
    const taglineY = useRef(new Animated.Value(20)).current;
    const dotsOpacity = useRef(new Animated.Value(0)).current;
    const shimmer = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        StatusBar.setBarStyle('light-content');
        StatusBar.setBackgroundColor('#1a0000');

        // Shimmer loop
        Animated.loop(
            Animated.sequence([
                Animated.timing(shimmer, { toValue: 1, duration: 1500, useNativeDriver: true }),
                Animated.timing(shimmer, { toValue: 0, duration: 1500, useNativeDriver: true }),
            ])
        ).start();

        // Main animation sequence
        Animated.sequence([
            // Rings appear first
            Animated.parallel([
                Animated.spring(ringScale1, { toValue: 1, friction: 6, tension: 30, useNativeDriver: true }),
                Animated.timing(ringOpacity1, { toValue: 0.3, duration: 600, useNativeDriver: true }),
            ]),
            Animated.parallel([
                Animated.spring(ringScale2, { toValue: 1, friction: 6, tension: 30, useNativeDriver: true }),
                Animated.timing(ringOpacity2, { toValue: 0.2, duration: 400, useNativeDriver: true }),
            ]),
            // Logo pops in
            Animated.parallel([
                Animated.spring(logoScale, { toValue: 1, friction: 4, tension: 50, useNativeDriver: true }),
                Animated.timing(logoOpacity, { toValue: 1, duration: 400, useNativeDriver: true }),
            ]),
            // Title slides up
            Animated.parallel([
                Animated.timing(titleOpacity, { toValue: 1, duration: 500, useNativeDriver: true }),
                Animated.spring(titleY, { toValue: 0, friction: 8, useNativeDriver: true }),
            ]),
            // Tagline
            Animated.parallel([
                Animated.timing(taglineOpacity, { toValue: 1, duration: 400, useNativeDriver: true }),
                Animated.spring(taglineY, { toValue: 0, friction: 8, useNativeDriver: true }),
            ]),
            // Dots
            Animated.timing(dotsOpacity, { toValue: 1, duration: 300, useNativeDriver: true }),
        ]).start(() => {
            setTimeout(() => { if (onFinish) onFinish(); }, 1000);
        });
    }, []);

    const shimmerOpacity = shimmer.interpolate({ inputRange: [0, 1], outputRange: [0.05, 0.18] });

    return (
        <View style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor="#1a0000" />

            {/* Layered radial gradient effect */}
            <View style={styles.gradientLayer1} />
            <View style={styles.gradientLayer2} />
            <View style={styles.gradientLayer3} />

            {/* Animated shimmer sweep */}
            <Animated.View style={[styles.shimmerLayer, { opacity: shimmerOpacity }]} />

            {/* Decorative rings */}
            <Animated.View style={[styles.ring, styles.ring1, {
                transform: [{ scale: ringScale1 }], opacity: ringOpacity1
            }]} />
            <Animated.View style={[styles.ring, styles.ring2, {
                transform: [{ scale: ringScale2 }], opacity: ringOpacity2
            }]} />
            <Animated.View style={[styles.ring, styles.ring3, { opacity: 0.06 }]} />

            {/* Logo card with glow */}
            <Animated.View style={[
                styles.logoWrapper,
                { opacity: logoOpacity, transform: [{ scale: logoScale }] }
            ]}>
                <View style={styles.logoGlow} />
                <View style={styles.logoCard}>
                    <Image
                        source={require('../../logo.jpeg')}
                        style={styles.logoImage}
                        resizeMode="contain"
                    />
                </View>
                <View style={styles.logoBadge}>
                    <Text style={styles.logoBadgeText}>HALAL ✦ PREMIUM</Text>
                </View>
            </Animated.View>

            {/* Brand name */}
            <Animated.View style={[styles.brandBlock, {
                opacity: titleOpacity, transform: [{ translateY: titleY }]
            }]}>
                <Text style={styles.brandName}>NBC</Text>
                <Text style={styles.brandFull}>Premium Beef Delivery</Text>
            </Animated.View>

            {/* Tagline */}
            <Animated.View style={[styles.taglineBlock, {
                opacity: taglineOpacity, transform: [{ translateY: taglineY }]
            }]}>
                <View style={styles.dividerLine} />
                <Text style={styles.tagline}>Fresh · Halal · Delivered to your door</Text>
                <View style={styles.dividerLine} />
            </Animated.View>

            {/* Loading dots */}
            <Animated.View style={[styles.dotsRow, { opacity: dotsOpacity }]}>
                <View style={[styles.dot, styles.dotActive]} />
                <View style={styles.dot} />
                <View style={styles.dot} />
            </Animated.View>
        </View>
    );
}

const LOGO_SIZE = Math.min(width * 0.42, 180);

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#1a0000',
        alignItems: 'center',
        justifyContent: 'center',
    },
    // Multi-layer background
    gradientLayer1: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: '#3d0000',
        opacity: 0.7,
        borderRadius: width,
        transform: [{ scale: 0.9 }],
    },
    gradientLayer2: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: '#7c0a02',
        opacity: 0.35,
        borderRadius: width * 1.2,
        transform: [{ scale: 0.6 }],
    },
    gradientLayer3: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: '#b91c1c',
        opacity: 0.12,
        borderRadius: width,
        transform: [{ scale: 0.4 }],
    },
    shimmerLayer: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: '#fbbf24',
    },
    // Decorative rings
    ring: {
        position: 'absolute',
        borderRadius: 9999,
        borderWidth: 1,
        borderColor: '#ef4444',
    },
    ring1: { width: width * 1.1, height: width * 1.1, borderColor: '#dc2626' },
    ring2: { width: width * 1.5, height: width * 1.5, borderColor: '#991b1b' },
    ring3: { width: width * 1.9, height: width * 1.9, borderColor: '#7f1d1d' },
    // Logo
    logoWrapper: { alignItems: 'center', marginBottom: 32 },
    logoGlow: {
        position: 'absolute',
        width: LOGO_SIZE + 40,
        height: LOGO_SIZE + 40,
        borderRadius: (LOGO_SIZE + 40) / 2,
        backgroundColor: '#ef4444',
        opacity: 0.2,
    },
    logoCard: {
        width: LOGO_SIZE,
        height: LOGO_SIZE,
        borderRadius: LOGO_SIZE / 2,
        backgroundColor: '#fff',
        overflow: 'hidden',
        borderWidth: 4,
        borderColor: '#fbbf24',
        shadowColor: '#dc2626',
        shadowOffset: { width: 0, height: 12 },
        shadowOpacity: 0.6,
        shadowRadius: 24,
        elevation: 24,
    },
    logoImage: {
        width: LOGO_SIZE,
        height: LOGO_SIZE,
    },
    logoBadge: {
        marginTop: 10,
        backgroundColor: 'rgba(251,191,36,0.15)',
        borderWidth: 1,
        borderColor: 'rgba(251,191,36,0.4)',
        borderRadius: 20,
        paddingHorizontal: 14,
        paddingVertical: 4,
    },
    logoBadgeText: {
        color: '#fbbf24',
        fontSize: 10,
        fontWeight: '700',
        letterSpacing: 2,
    },
    // Brand
    brandBlock: { alignItems: 'center', marginBottom: 8 },
    brandName: {
        fontSize: 52,
        fontWeight: '900',
        color: '#ffffff',
        letterSpacing: 8,
        textShadowColor: '#dc2626',
        textShadowOffset: { width: 0, height: 0 },
        textShadowRadius: 20,
    },
    brandFull: {
        fontSize: 16,
        fontWeight: '300',
        color: 'rgba(255,255,255,0.8)',
        letterSpacing: 4,
        textTransform: 'uppercase',
        marginTop: -4,
    },
    // Tagline
    taglineBlock: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginTop: 16,
        paddingHorizontal: 32,
    },
    dividerLine: {
        flex: 1,
        height: 1,
        backgroundColor: 'rgba(255,255,255,0.2)',
    },
    tagline: {
        color: 'rgba(255,255,255,0.5)',
        fontSize: 11,
        letterSpacing: 1,
    },
    // Dots
    dotsRow: {
        flexDirection: 'row',
        gap: 8,
        position: 'absolute',
        bottom: 60,
    },
    dot: {
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: 'rgba(255,255,255,0.25)',
    },
    dotActive: {
        backgroundColor: '#ef4444',
        width: 18,
    },
});
