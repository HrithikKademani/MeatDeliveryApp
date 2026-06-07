import { Stack, Redirect } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { View, ActivityIndicator } from 'react-native';

export default function AuthLayout() {
    const { user, isLoading } = useAuth();

    if (isLoading) {
        return (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff' }}>
                <ActivityIndicator size="large" color="#dc2626" />
            </View>
        );
    }

    // If already logged in, redirect away from auth screens
    if (user) {
        if (user.role === 'admin') return <Redirect href="/(admin)/dashboard" />;
        if (user.role === 'delivery_boy' || user.role === 'delivery') return <Redirect href="/(delivery)/dashboard" />;
        return <Redirect href="/(customer)/home" />;
    }

    return (
        <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="login" />
            <Stack.Screen name="register" />
        </Stack>
    );
}
