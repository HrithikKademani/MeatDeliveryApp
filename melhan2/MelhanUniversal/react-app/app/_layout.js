import { Slot, useRouter, useSegments, useRootNavigationState, Redirect, usePathname } from 'expo-router';
import { AuthProvider, useAuth } from '../../src/context/AuthContext';
import { CartProvider } from '../../src/context/CartContext';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { View, ActivityIndicator, Text } from 'react-native';
import { useEffect, useState } from 'react';
import AppSplashScreen from '../../src/components/AppSplashScreen';

export function RouterGuard({ children }) {
    const { user, isLoading } = useAuth();
    const segments = useSegments();
    const pathname = usePathname();
    const router = useRouter();
    const navigationState = useRootNavigationState();

    const inAuthGroup = segments[0] === '(auth)' || pathname.startsWith('/login') || pathname.startsWith('/register');

    useEffect(() => {
        if (!navigationState?.key || isLoading) return;

        if (!user && !inAuthGroup) {
            router.replace('/(auth)/login');
        } else if (user && inAuthGroup) {
            router.replace(user.role === 'admin' ? '/(admin)/dashboard' : '/(customer)/home');
        }
    }, [user, inAuthGroup, isLoading, navigationState?.key, pathname]);

    if (isLoading || !navigationState?.key) {
        return (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#7c0a02' }}>
                <ActivityIndicator size="large" color="#ffffff" />
            </View>
        );
    }

    if (!user && !inAuthGroup) {
        return <Redirect href="/(auth)/login" />;
    }

    return children;
}

export default function RootLayout() {
    const [showSplash, setShowSplash] = useState(true);

    if (showSplash) {
        return (
            <SafeAreaProvider>
                <AppSplashScreen onFinish={() => setShowSplash(false)} />
            </SafeAreaProvider>
        );
    }

    return (
        <SafeAreaProvider>
            <AuthProvider>
                <CartProvider>
                    <RouterGuard>
                        <Slot />
                    </RouterGuard>
                </CartProvider>
            </AuthProvider>
        </SafeAreaProvider>
    );
}
