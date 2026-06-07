import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const PerformanceOverview = ({ stats }) => {
    return (
        <View style={styles.container}>
            <Text style={styles.sectionTitle}>Performance Overview</Text>

            <View style={styles.statsGrid}>
                <View style={styles.statBox}>
                    <View style={[styles.iconContainer, { backgroundColor: '#dcfce7' }]}>
                        <Ionicons name="checkmark-circle-outline" size={24} color="#16a34a" />
                    </View>
                    <Text style={styles.statValue}>{stats?.totalOrders || 0}</Text>
                    <Text style={styles.statLabel}>Total Orders</Text>
                </View>

                <View style={styles.statBox}>
                    <View style={[styles.iconContainer, { backgroundColor: '#fef9c3' }]}>
                        <Ionicons name="today-outline" size={24} color="#ca8a04" />
                    </View>
                    <Text style={styles.statValue}>{stats?.todayOrders || 0}</Text>
                    <Text style={styles.statLabel}>Today's Orders</Text>
                </View>

                <View style={styles.statBox}>
                    <View style={[styles.iconContainer, { backgroundColor: '#eff6ff' }]}>
                        <Ionicons name="wallet-outline" size={24} color="#2563eb" />
                    </View>
                    <Text style={styles.statValue}>₹{stats?.earnings || 0}</Text>
                    <Text style={styles.statLabel}>Total Earnings</Text>
                </View>

                <View style={styles.statBox}>
                    <View style={[styles.iconContainer, { backgroundColor: '#ffedd5' }]}>
                        <Ionicons name="star-outline" size={24} color="#ea580c" />
                    </View>
                    <Text style={styles.statValue}>{stats?.rating || 'N/A'}</Text>
                    <Text style={styles.statLabel}>Driver Rating</Text>
                </View>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        backgroundColor: 'white',
        borderRadius: 16,
        padding: 20,
        marginBottom: 20,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#0f172a',
        marginBottom: 16,
    },
    statsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 12,
    },
    statBox: {
        flex: 1,
        minWidth: '45%',
        backgroundColor: '#f8fafc',
        borderRadius: 12,
        padding: 16,
        alignItems: 'center',
    },
    iconContainer: {
        width: 44,
        height: 44,
        borderRadius: 22,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 8,
    },
    statValue: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#0f172a',
    },
    statLabel: {
        fontSize: 12,
        color: '#64748b',
        marginTop: 2,
    },
});

export default PerformanceOverview;
