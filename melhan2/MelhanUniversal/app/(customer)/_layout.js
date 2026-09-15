import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function CustomerLayout() {
    const insets = useSafeAreaInsets();

    return (
        <Tabs
            screenOptions={({ route }) => ({
                headerShown: false,
                tabBarActiveTintColor: '#dc2626',
                tabBarInactiveTintColor: '#94a3b8',
                tabBarStyle: {
                    backgroundColor: 'white',
                    borderTopWidth: 1,
                    borderTopColor: '#f1f5f9',
                    paddingTop: 8,
                    paddingBottom: Math.max(insets.bottom, 10),
                    height: 60 + Math.max(insets.bottom, 10),
                },
                tabBarLabelStyle: {
                    fontSize: 11,
                    fontWeight: '600',
                },
                tabBarIcon: ({ color, size, focused }) => {
                    let icon;
                    if (route.name === 'home')
                        icon = focused ? 'home' : 'home-outline';
                    else if (route.name === 'products')
                        icon = focused ? 'grid' : 'grid-outline';
                    else if (route.name === 'orders')
                        icon = focused ? 'receipt' : 'receipt-outline';
                    else if (route.name === 'profile')
                        icon = focused ? 'person' : 'person-outline';

                    return <Ionicons name={icon} size={size} color={color} />;
                },
            })}
        >
            <Tabs.Screen name="home" options={{ title: 'Home' }} />
            <Tabs.Screen name="products" options={{ title: 'Products' }} />
            <Tabs.Screen name="orders" options={{ title: 'Orders' }} />
            <Tabs.Screen name="profile" options={{ title: 'Profile' }} />

            {/* Hidden Routes - not shown in tab bar */}
            <Tabs.Screen name="cart" options={{ href: null }} />
            <Tabs.Screen name="delivery_orders" options={{ href: null }} />
            <Tabs.Screen name="logout" options={{ href: null }} />
            <Tabs.Screen name="dashboard" options={{ href: null }} />
            <Tabs.Screen name="contacts" options={{ href: null }} />
            <Tabs.Screen name="settings" options={{ href: null }} />
        </Tabs>
    );
}


