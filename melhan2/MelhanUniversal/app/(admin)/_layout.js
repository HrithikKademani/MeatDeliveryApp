import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

export default function AdminLayout() {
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
                    else if (route.name === 'profile')
                        icon = focused ? 'person' : 'person-outline';

                    return <Ionicons name={icon} size={size} color={color} />;
                },
            })}
        >
            <Tabs.Screen name="dashboard" options={{ title: 'Dashboard' }} />
            <Tabs.Screen name="orders" options={{ title: 'Orders' }} />
            <Tabs.Screen name="products" options={{ title: 'Products' }} />
            <Tabs.Screen name="users" options={{ title: 'Users' }} />
            <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
            <Tabs.Screen name="profile" options={{ title: 'Profile' }} />

            {/* Hidden routes */}
            <Tabs.Screen name="contacts" options={{ href: null }} />
        </Tabs>
    );
}
