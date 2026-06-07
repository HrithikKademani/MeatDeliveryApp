import { View, Text } from 'react-native';
import { useAuth } from '../../../src/context/AuthContext';
import { useEffect, useRef } from 'react';

export default function Logout() {
    const { logout } = useAuth();
    const hasCalled = useRef(false);

    useEffect(() => {
        if (!hasCalled.current) {
            hasCalled.current = true;
            console.log('[LogoutScreen] Triggering logout...');
            logout();
        }
    }, [logout]);

    return (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'white' }}>
            <Text>Signing out...</Text>
        </View>
    );
}
