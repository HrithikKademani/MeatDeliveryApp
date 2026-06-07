import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

export default function DeliveryLayout() {
    return (
        <Tabs
            screenOptions={({ route }) => ({
                headerShown: false,
                tabBarActiveTintColor: '#22c55e', // Green for delivery
                tabBarInactiveTintColor: 'gray',
                tabBarIcon: ({ color, size, focused }) => {
                    let icon;
                    if (route.name === 'dashboard')
                        icon = focused ? 'bicycle' : 'bicycle-outline';
                    else if (route.name === 'profile')
                        icon = focused ? 'person' : 'person-outline';

                    return <Ionicons name={icon} size={size} color={color} />;
                },
            })}
        >
            <Tabs.Screen name="dashboard" options={{ title: 'Deliveries' }} />
            <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
        </Tabs>
    );
}
