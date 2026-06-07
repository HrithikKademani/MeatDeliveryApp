import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../../src/context/AuthContext';
import { ActivityIndicator, View, Text } from 'react-native';

export default function AdminLayout() {
    const { user, isLoading } = useAuth();

    // The Root layout handles !user redirection. 
    // This layout only ensures that if a user IS logged in, they have the correct role.
    if (isLoading || !user) {
        return (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                <ActivityIndicator size="large" color="#dc2626" />
            </View>
        );
    }

    if (user.role !== 'admin') {
        return (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                <Text>Access Denied. Redirecting...</Text>
            </View>
        );
    }

    return (
        <Tabs
            screenOptions={({ route }) => ({
                headerShown: false,
                tabBarActiveTintColor: '#dc2626',
                tabBarInactiveTintColor: 'gray',
                tabBarIcon: ({ color, size, focused }) => {
                    let icon;
                    if (route.name === 'dashboard')
                        icon = focused ? 'stats-chart' : 'stats-chart-outline';
                    else if (route.name === 'orders')
                        icon = focused ? 'file-tray-full' : 'file-tray-full-outline';
                    else if (route.name === 'products')
                        icon = focused ? 'cube' : 'cube-outline';
                    else if (route.name === 'users')
                        icon = focused ? 'people' : 'people-outline';
                    else if (route.name === 'settings')
                        icon = focused ? 'settings' : 'settings-outline';
                    else if (route.name === 'logout')
                        icon = focused ? 'log-out' : 'log-out-outline';

                    return <Ionicons name={icon} size={size} color={color} />;
                },
            })}
        >
            <Tabs.Screen name="dashboard" options={{ title: 'Dashboard' }} />
            <Tabs.Screen name="orders" options={{ title: 'Orders' }} />
            <Tabs.Screen name="products" options={{ title: 'Products' }} />
            <Tabs.Screen name="users" options={{ title: 'Users' }} />
            <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
            <Tabs.Screen name="logout" options={{ title: 'Logout' }} />
        </Tabs>
    );
}
