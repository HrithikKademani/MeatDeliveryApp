import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

const DeliveryMap = ({ isOutForDelivery }) => {
    return (
        <View style={styles.webContainer}>
            <Text style={styles.webText}>🗺️ Live Map is only available on Mobile App</Text>
            <Text style={styles.webSubText}>{isOutForDelivery ? 'Order is Out for Delivery!' : 'Waiting for delivery to start...'}</Text>
        </View>
    );
};

const styles = StyleSheet.create({
    webContainer: {
        backgroundColor: '#f1f5f9',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: 200,
        borderRadius: 12,
        padding: 20
    },
    webText: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#64748b',
        textAlign: 'center'
    },
    webSubText: {
        marginTop: 8,
        color: '#94a3b8',
        textAlign: 'center'
    }
});

export default DeliveryMap;
