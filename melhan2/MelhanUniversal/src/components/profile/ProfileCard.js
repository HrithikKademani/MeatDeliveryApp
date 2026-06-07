import React from 'react';
import { View, Text, StyleSheet, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const ProfileCard = ({ profile, role }) => {
    const creationDate = profile?.created_at ? new Date(profile.created_at).toLocaleDateString() : 'N/A';

    return (
        <View style={styles.card}>
            <View style={styles.avatarContainer}>
                {profile?.avatar_url ? (
                    <Image source={{ uri: profile.avatar_url }} style={styles.avatar} />
                ) : (
                    <View style={styles.avatarPlaceholder}>
                        <Text style={styles.avatarText}>{(profile?.name || 'U').charAt(0).toUpperCase()}</Text>
                    </View>
                )}
            </View>

            <View style={styles.infoContainer}>
                <Text style={styles.name}>{profile?.name || 'User'}</Text>
                <Text style={styles.email}>{profile?.email}</Text>

                <View style={styles.detailRow}>
                    <Ionicons name="call-outline" size={16} color="#64748b" />
                    <Text style={styles.detailText}>{profile?.phone || 'No phone number'}</Text>
                </View>

                <View style={styles.detailRow}>
                    <Ionicons name="shield-checkmark-outline" size={16} color="#64748b" />
                    <Text style={[styles.detailText, styles.roleText]}>{role?.toUpperCase() || 'CUSTOMER'}</Text>
                </View>

                <View style={styles.detailRow}>
                    <Ionicons name="calendar-outline" size={16} color="#64748b" />
                    <Text style={styles.detailText}>Joined: {creationDate}</Text>
                </View>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    card: {
        backgroundColor: 'white',
        borderRadius: 16,
        padding: 20,
        flexDirection: 'row',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 3,
        marginBottom: 20,
    },
    avatarContainer: {
        marginRight: 20,
    },
    avatar: {
        width: 80,
        height: 80,
        borderRadius: 40,
    },
    avatarPlaceholder: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: '#dc2626',
        justifyContent: 'center',
        alignItems: 'center',
    },
    avatarText: {
        color: 'white',
        fontSize: 32,
        fontWeight: 'bold',
    },
    infoContainer: {
        flex: 1,
    },
    name: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#0f172a',
        marginBottom: 4,
    },
    email: {
        fontSize: 14,
        color: '#64748b',
        marginBottom: 12,
    },
    detailRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 4,
        gap: 8,
    },
    detailText: {
        fontSize: 13,
        color: '#475569',
    },
    roleText: {
        color: '#dc2626',
        fontWeight: '700',
    },
});

export default ProfileCard;
