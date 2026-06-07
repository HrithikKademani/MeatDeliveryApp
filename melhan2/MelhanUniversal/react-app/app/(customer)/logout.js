import { View, ActivityIndicator } from 'react-native';
import { useAuth } from '../../../src/context/AuthContext';
import { useEffect, useRef } from 'react';

export default function Logout() {
    const { logout } = useAuth();
    const hasCalledLogout = useRef(false);

    useEffect(() => {
        if (!hasCalledLogout.current) {
            hasCalledLogout.current = true;
            logout();
        }
    }, [logout]);

    return (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
            <ActivityIndicator color="#2563eb" size="large" />
        </View>
    );
}
