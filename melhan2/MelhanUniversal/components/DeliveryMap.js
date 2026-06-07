import React, { useEffect, useState, useRef } from 'react';
import { StyleSheet, View, Text, ActivityIndicator, Platform } from 'react-native';
import { supabase } from '../src/lib/supabase';

let MapView, Marker, Polyline, PROVIDER_GOOGLE;
if (Platform.OS !== 'web') {
    try {
        const Maps = require('react-native-maps');
        MapView = Maps.default;
        Marker = Maps.Marker;
        Polyline = Maps.Polyline;
        PROVIDER_GOOGLE = Maps.PROVIDER_GOOGLE;
    } catch (e) {
        console.warn('Maps module not found', e);
    }
}

const DeliveryMap = ({ orderId, shopId, customerAddress, isOutForDelivery }) => {
    // WEB FALLBACK (Double protection)
    if (Platform.OS === 'web') {
        return (
            <View style={styles.webContainer}>
                <Text style={styles.webText}>🗺️ Live Map is only available on Mobile App</Text>
                <Text style={styles.webSubText}>{isOutForDelivery ? 'Order is Out for Delivery!' : 'Waiting for delivery to start...'}</Text>
            </View>
        );
    }

    const mapRef = useRef(null);
    const [shopCoords, setShopCoords] = useState(null);
    const [customerCoords, setCustomerCoords] = useState(null);
    const [driverLocation, setDriverLocation] = useState(null);
    const [loading, setLoading] = useState(true);

    // 1. Geocode Addresses
    useEffect(() => {
        const fetchCoordinates = async () => {
            try {
                // Fetch Shop Coords (from shop_settings table or hardcoded for now)
                const shopLat = 12.7904, shopLng = 78.7166;
                setShopCoords({ latitude: shopLat, longitude: shopLng });

                // Geocode Customer Address
                const geocodeUrl = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(customerAddress)}&countrycodes=in&limit=1`;
                const response = await fetch(geocodeUrl, {
                    headers: { 'User-Agent': 'MelhanUniversal-App' }
                });

                // Safety check for non-JSON responses (prevents JSON Parse error)
                const contentType = response.headers.get('content-type');
                if (!response.ok || !contentType || !contentType.includes('application/json')) {
                    console.log('[Geocode] Non-JSON response received, skipping...');
                    return;
                }

                if (response.status === 429) {
                    console.warn('[Geocode] Rate limited. Skipping georender.');
                    return;
                }

                const data = await response.json();

                if (data && data.length > 0) {
                    setCustomerCoords({
                        latitude: parseFloat(data[0].lat),
                        longitude: parseFloat(data[0].lon)
                    });
                }
            } catch (error) {
                console.error('Geocoding error:', error);
            } finally {
                setLoading(false);
            }
        };

        if (customerAddress) fetchCoordinates();
    }, [customerAddress]);

    // 2. Subscribe to Realtime Driver Location
    useEffect(() => {
        if (!isOutForDelivery || !orderId) return;

        const sub = supabase
            .channel(`order_tracking_${orderId}`)
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'order_live_location',
                    filter: `order_id=eq.${orderId}`
                },
                (payload) => {
                    if (payload.new) {
                        const { lat, lng } = payload.new;
                        setDriverLocation({ latitude: lat, longitude: lng });
                    }
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(sub);
        };
    }, [orderId, isOutForDelivery]);

    // 3. Fit Map to Markers
    useEffect(() => {
        if (mapRef.current && shopCoords && customerCoords) {
            const markers = [shopCoords, customerCoords];
            if (driverLocation) markers.push(driverLocation);

            mapRef.current.fitToCoordinates(markers, {
                edgePadding: { top: 50, right: 50, bottom: 50, left: 50 },
                animated: true,
            });
        }
    }, [shopCoords, customerCoords, driverLocation]);

    if (loading || !shopCoords || !customerCoords) {
        return (
            <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#dc2626" />
                <Text style={styles.loadingText}>Loading Map...</Text>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <MapView
                ref={mapRef}
                style={styles.map}
                provider={PROVIDER_GOOGLE}
                initialRegion={{
                    latitude: (shopCoords.latitude + customerCoords.latitude) / 2,
                    longitude: (shopCoords.longitude + customerCoords.longitude) / 2,
                    latitudeDelta: 0.05,
                    longitudeDelta: 0.05,
                }}
            >
                {/* Shop Marker */}
                <Marker coordinate={shopCoords} title="Shop" description="Store Location">
                    <View style={styles.storeMarker}>
                        <Text>🏪</Text>
                    </View>
                </Marker>

                {/* Customer Marker */}
                <Marker coordinate={customerCoords} title="Delivery Location" description={customerAddress}>
                    <View style={styles.customerMarker}>
                        <Text>📍</Text>
                    </View>
                </Marker>

                {/* Driver Marker (Live) */}
                {driverLocation && (
                    <Marker coordinate={driverLocation} title="Driver" description="Out for Delivery">
                        <View style={styles.driverMarker}>
                            <Text>🛵</Text>
                        </View>
                    </Marker>
                )}

                {/* Route Line */}
                <Polyline
                    coordinates={[shopCoords, driverLocation || shopCoords, customerCoords]}
                    strokeColor="#dc2626"
                    strokeWidth={3}
                />
            </MapView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, borderRadius: 12, overflow: 'hidden' },
    webContainer: { backgroundColor: '#f1f5f9', justifyContent: 'center', alignItems: 'center', minHeight: 200 },
    webText: { fontSize: 16, fontWeight: 'bold', color: '#64748b' },
    webSubText: { marginTop: 8, color: '#94a3b8' },
    map: { width: '100%', height: '100%' },
    loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f1f5f9' },
    loadingText: { marginTop: 8, color: '#64748b' },
    storeMarker: { backgroundColor: 'white', padding: 4, borderRadius: 12, borderWidth: 1, borderColor: '#dc2626' },
    customerMarker: { backgroundColor: 'white', padding: 4, borderRadius: 12, borderWidth: 1, borderColor: '#16a34a' },
    driverMarker: { backgroundColor: 'white', padding: 6, borderRadius: 20, borderWidth: 2, borderColor: '#2563eb' }
});

export default DeliveryMap;
