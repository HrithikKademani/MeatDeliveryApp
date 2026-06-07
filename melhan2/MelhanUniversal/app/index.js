import { View, ActivityIndicator } from 'react-native';
import { Redirect } from 'expo-router';
import { useAuth } from '../src/context/AuthContext';

export default function Index() {
    const { user, isLoading } = useAuth();

    // Show spinner while AuthContext is checking AsyncStorage
    if (isLoading) {
        return (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff' }}>
                <ActivityIndicator size="large" color="#dc2626" />
            </View>
        );
    }

    // Once loaded, redirect immediately — no rootNavigationState check needed
    if (!user) {
        return <Redirect href="/(auth)/login" />;
    }

    if (user.role === 'admin') {
        return <Redirect href="/(admin)/dashboard" />;
    }

    if (user.role === 'delivery_boy' || user.role === 'delivery') {
        return <Redirect href="/(delivery)/dashboard" />;
    }

    return <Redirect href="/(customer)/home" />;
}
