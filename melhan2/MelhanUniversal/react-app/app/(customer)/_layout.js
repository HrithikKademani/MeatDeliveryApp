import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../../src/context/AuthContext';
import { ActivityIndicator, View } from 'react-native';

export default function CustomerLayout() {
    const { user, isLoading } = useAuth();

    // Redirection to login is handled by the root RouterGuard.
    if (isLoading || !user) {
        return (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                <ActivityIndicator size="large" color="#2563eb" />
            </View>
        );
    }

    return (
        <Tabs
            screenOptions={({ route }) => ({
                headerShown: false,
                tabBarActiveTintColor: '#2563eb',
                tabBarInactiveTintColor: 'gray',
                tabBarIcon: ({ color, size, focused }) => {
                    let icon;
                    if (route.name === 'home')
                        icon = focused ? 'home' : 'home-outline';
                    else if (route.name === 'orders')
                        icon = focused ? 'receipt' : 'receipt-outline';
                    else if (route.name === 'profile')
                        icon = focused ? 'person' : 'person-outline';
                    else if (route.name === 'settings')
                        icon = focused ? 'settings' : 'settings-outline';
                    else if (route.name === 'logout')
                        icon = focused ? 'log-out' : 'log-out-outline';

                    return <Ionicons name={icon} size={size} color={color} />;
                },
            })}
        >
            <Tabs.Screen name="home" options={{ title: 'Home' }} />
            <Tabs.Screen name="orders" options={{ title: 'Orders' }} />
            <Tabs.Screen name="profile" options={{ title: user?.name ? user.name.split(' ')[0] : 'Profile' }} />
            <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
            <Tabs.Screen name="logout" options={{ title: 'Logout' }} />

            {/* Hidden Routes */}
            <Tabs.Screen name="cart" options={{ href: null }} />
            <Tabs.Screen name="delivery_orders" options={{ href: null }} />
            <Tabs.Screen name="dashboard" options={{ href: null }} />
            <Tabs.Screen name="contacts" options={{ href: null }} />
        </Tabs>
    );
}
