import React from 'react';
import { useAuth } from '../../src/context/AuthContext';
import ProfileScreen from '../../src/components/profile/ProfileScreen';

export default function DeliveryProfile() {
    const { user, logout } = useAuth();

    return (
        <ProfileScreen
            user={user}
            logout={logout}
            role="delivery"
        />
    );
}
