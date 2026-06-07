import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

export default function DeliveryLayout() {
    return (
        <Tabs
            screenOptions={{
                headerShown: false,
                tabBarActiveTintColor: '#22c55e',
                tabBarInactiveTintColor: '#94a3b8',
                tabBarStyle: {
                    height: 60,
                    paddingBottom: 10,
                    paddingTop: 8,
                    backgroundColor: 'white',
                    borderTopColor: '#f1f5f9',
                },
                tabBarLabelStyle: {
                    fontSize: 11,
                    fontWeight: '600',
                }
            }}
        >
            <Tabs.Screen
                name="index"
                options={{
                    title: 'Bikes',
                    tabBarLabel: 'Deliveries',
                    tabBarIcon: ({ color, focused }) => (
                        <Ionicons name={focused ? 'bicycle' : 'bicycle-outline'} size={24} color={color} />
                    ),
                }}
            />
            <Tabs.Screen
                name="order-history"
                options={{
                    title: 'History',
                    tabBarLabel: 'History',
                    tabBarIcon: ({ color, focused }) => (
                        <Ionicons name={focused ? 'receipt' : 'receipt-outline'} size={24} color={color} />
                    ),
                }}
            />
            <Tabs.Screen
                name="profile"
                options={{
                    title: 'Profile',
                    tabBarLabel: 'Profile',
                    tabBarIcon: ({ color, focused }) => (
                        <Ionicons name={focused ? 'person' : 'person-outline'} size={24} color={color} />
                    ),
                }}
            />
        </Tabs>
    );
}
