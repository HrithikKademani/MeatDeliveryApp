import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView, Alert, ActivityIndicator, Modal } from 'react-native';
import { supabase } from '../../src/lib/supabase';
import { useAuth } from '../../src/context/AuthContext';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

export default function AdminSettings() {
    const { logout } = useAuth();
    const router = useRouter();
    const [shopAddress, setShopAddress] = useState('');
    const [coords, setCoords] = useState(null);
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState(null);

    // Category Management State
    const [categories, setCategories] = useState([]);
    const [showCategoryModal, setShowCategoryModal] = useState(false);
    const [editingCategory, setEditingCategory] = useState(null);
    const [categoryName, setCategoryName] = useState('');

    const handleLogout = async () => {
        Alert.alert('Logout', 'Are you sure you want to logout?', [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Logout',
                style: 'destructive',
                onPress: async () => {
                    await logout();
                }
            }
        ]);
    };

    // 1. Fetch existing settings
    useEffect(() => {
        const fetchSettings = async () => {
            try {
                const { data, error } = await supabase
                    .from('site_settings')
                    .select('*')
                    .eq('key', 'main_shop')
                    .maybeSingle();

                if (data) {
                    setShopAddress(data.address_text || '');
                    if (data.latitude && data.longitude) {
                        setCoords([data.latitude, data.longitude]);
                    }
                }
            } catch (err) {
                console.error("Failed to load settings:", err);
            }
        };
        fetchSettings();
        fetchCategories();
    }, []);

    // 2. Handle Update
    const handleUpdate = async () => {
        setLoading(true);
        setMessage(null);

        // Helper: Direct fetch to Nominatim (OSM)
        const fetchGeo = async (q) => {
            try {
                const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&limit=1&countrycodes=in`, {
                    headers: { 'User-Agent': 'MelhanUniversal/1.0' }
                });
                if (!res.ok) return null;
                const data = await res.json();
                return (data && data.length > 0) ? data[0] : null;
            } catch (e) {
                return null;
            }
        };

        try {
            if (!shopAddress) throw new Error("Address cannot be empty.");

            let geoData = null;
            let currentQuery = shopAddress;

            // Progressive fallback
            for (let i = 0; i < 3; i++) {
                geoData = await fetchGeo(currentQuery);
                if (geoData) break;

                const parts = currentQuery.split(',');
                if (parts.length <= 1) break;
                parts.shift();
                currentQuery = parts.join(',').trim();
                await new Promise(r => setTimeout(r, 800));
            }

            if (!geoData) {
                // Try broad
                geoData = await fetchGeo(`${shopAddress}, India`);
            }

            if (!geoData) {
                throw new Error("Could not locate address. Please check spelling.");
            }

            const newLat = parseFloat(geoData.lat);
            const newLng = parseFloat(geoData.lon);

            // Step B: Save to Supabase
            const { error: upsertError } = await supabase
                .from('site_settings')
                .upsert({
                    key: 'main_shop',
                    address_text: shopAddress,
                    latitude: newLat,
                    longitude: newLng,
                    updated_at: new Date()
                }, { onConflict: 'key' });

            if (upsertError) throw upsertError;

            setCoords([newLat, newLng]);
            setMessage({ type: 'success', text: 'Shop location updated!' });
            Alert.alert("Success", "Shop settings updated successfully.");

        } catch (err) {
            console.error("Update failed:", err);
            setMessage({ type: 'error', text: err.message });
            Alert.alert("Error", err.message);
        } finally {
            setLoading(false);
        }
    };

    // Category Management Functions
    // Categories are extracted from distinct product.category values (no separate table needed)
    const fetchCategories = async () => {
        try {
            const { data, error } = await supabase
                .from('products')
                .select('category')
                .not('category', 'is', null);

            if (error) throw error;

            // Extract unique categories and format as objects for UI compatibility
            const unique = [...new Set((data || []).map(p => p.category).filter(Boolean))].sort();
            setCategories(unique.map((name, idx) => ({ id: idx.toString(), name })));
        } catch (err) {
            console.error('Fetch categories error:', err);
            setCategories([]);
        }
    };

    const handleSaveCategory = async () => {
        if (!categoryName.trim()) {
            Alert.alert('Error', 'Category name is required');
            return;
        }

        try {
            if (editingCategory) {
                // Rename: update all products with old category name to new name
                const { error } = await supabase
                    .from('products')
                    .update({ category: categoryName.trim() })
                    .eq('category', editingCategory.name);

                if (error) throw error;
                Alert.alert('Success', 'Category renamed on all products');
            } else {
                // New categories are created when assigned to a product.
                // Just show a tip since there's no standalone categories table.
                Alert.alert('Info', `Category "${categoryName.trim()}" will be available when you assign it to a product in the Products section.`);
            }

            setShowCategoryModal(false);
            setCategoryName('');
            setEditingCategory(null);
            fetchCategories();
        } catch (err) {
            console.error('Save category error:', err);
            Alert.alert('Error', 'Failed to save category');
        }
    };

    const handleDeleteCategory = (category) => {
        Alert.alert(
            'Delete Category',
            `Remove category "${category.name}" from all products?`,
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Remove',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            // Set category to null for all products with this category
                            const { error } = await supabase
                                .from('products')
                                .update({ category: null })
                                .eq('category', category.name);

                            if (error) throw error;
                            Alert.alert('Success', 'Category removed from products');
                            fetchCategories();
                        } catch (err) {
                            console.error('Delete category error:', err);
                            Alert.alert('Error', 'Failed to remove category');
                        }
                    }
                }
            ]
        );
    };

    const openEditCategory = (category) => {
        setEditingCategory(category);
        setCategoryName(category.name);
        setShowCategoryModal(true);
    };

    return (
        <View style={styles.container}>
            <ScrollView>
                <View style={styles.header}>
                    <Text style={styles.title}>⚙️ Store Settings</Text>
                    <Text style={styles.subtitle}>Manage global configuration</Text>
                </View>

                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>📍 Primary Shop Location</Text>
                    <Text style={styles.helperText}>
                        Used as starting point for delivery routes.
                    </Text>

                    <Text style={styles.label}>Full Shop Address</Text>
                    <TextInput
                        style={styles.input}
                        value={shopAddress}
                        onChangeText={setShopAddress}
                        placeholder="e.g. 123 Main St, Bengaluru"
                        multiline
                    />

                    {coords && (
                        <View style={styles.infoBox}>
                            <Text style={styles.infoText}>
                                Current Coordinates: {coords[0].toFixed(5)}, {coords[1].toFixed(5)}
                            </Text>
                        </View>
                    )}

                    <TouchableOpacity
                        style={[styles.btn, loading && styles.btnDisabled]}
                        onPress={handleUpdate}
                        disabled={loading}
                    >
                        {loading ? <ActivityIndicator color="white" /> : <Text style={styles.btnText}>Update Location</Text>}
                    </TouchableOpacity>

                    {message && (
                        <Text style={[styles.message, message.type === 'error' ? styles.error : styles.success]}>
                            {message.text}
                        </Text>
                    )}
                </View>

                {/* Category Management Section */}
                <View style={styles.card}>
                    <View style={styles.categoryHeader}>
                        <Text style={styles.sectionTitle}>🏷️ Product Categories</Text>
                        <TouchableOpacity
                            style={styles.addCategoryBtn}
                            onPress={() => {
                                setEditingCategory(null);
                                setCategoryName('');
                                setShowCategoryModal(true);
                            }}
                        >
                            <Ionicons name="add-circle" size={24} color="#2563eb" />
                        </TouchableOpacity>
                    </View>
                    <Text style={styles.helperText}>Manage product categories</Text>

                    {categories.length === 0 ? (
                        <Text style={styles.emptyText}>No categories yet. Add one!</Text>
                    ) : (
                        categories.map(cat => (
                            <View key={cat.id} style={styles.categoryItem}>
                                <Text style={styles.categoryName}>{cat.name}</Text>
                                <View style={styles.categoryActions}>
                                    <TouchableOpacity onPress={() => openEditCategory(cat)} style={styles.iconBtn}>
                                        <Ionicons name="pencil" size={18} color="#2563eb" />
                                    </TouchableOpacity>
                                    <TouchableOpacity onPress={() => handleDeleteCategory(cat)} style={styles.iconBtn}>
                                        <Ionicons name="trash" size={18} color="#ef4444" />
                                    </TouchableOpacity>
                                </View>
                            </View>
                        ))
                    )}
                </View>
            </ScrollView>

            {/* Category Modal */}
            <Modal visible={showCategoryModal} transparent animationType="slide">
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>
                                {editingCategory ? 'Edit Category' : 'Add Category'}
                            </Text>
                            <TouchableOpacity onPress={() => setShowCategoryModal(false)}>
                                <Ionicons name="close" size={24} />
                            </TouchableOpacity>
                        </View>

                        <Text style={styles.label}>Category Name</Text>
                        <TextInput
                            style={styles.input}
                            value={categoryName}
                            onChangeText={setCategoryName}
                            placeholder="e.g. Chicken, Mutton, Fish"
                        />

                        <TouchableOpacity style={styles.btn} onPress={handleSaveCategory}>
                            <Text style={styles.btnText}>
                                {editingCategory ? 'Update' : 'Add'} Category
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            {/* Logout Button */}
            <View style={styles.logoutContainer}>
                <TouchableOpacity
                    style={styles.logoutBtn}
                    onPress={handleLogout}
                >
                    <Ionicons name="log-out-outline" size={20} color="#ef4444" />
                    <Text style={styles.logoutText}>Logout</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f8fafc' },
    header: { padding: 20, backgroundColor: 'white', marginBottom: 16 },
    title: { fontSize: 24, fontWeight: 'bold', color: '#0f172a' },
    subtitle: { color: '#64748b', marginTop: 4 },
    card: { backgroundColor: 'white', margin: 16, padding: 20, borderRadius: 12, elevation: 2 },
    sectionTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 8, borderBottomWidth: 1, borderBottomColor: '#f1f5f9', paddingBottom: 8 },
    helperText: { color: '#64748b', fontSize: 13, marginBottom: 20 },
    label: { fontWeight: 'bold', marginBottom: 8, color: '#334155' },
    input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, padding: 12, fontSize: 16, minHeight: 80, textAlignVertical: 'top', marginBottom: 16 },
    infoBox: { backgroundColor: '#f0f9ff', padding: 12, borderRadius: 8, marginBottom: 20, borderWidth: 1, borderColor: '#bae6fd' },
    infoText: { color: '#0369a1', fontWeight: 'bold', fontSize: 13 },
    btn: { backgroundColor: '#2563eb', padding: 16, borderRadius: 8, alignItems: 'center' },
    btnDisabled: { opacity: 0.7 },
    btnText: { color: 'white', fontWeight: 'bold', fontSize: 16 },
    message: { marginTop: 16, textAlign: 'center', fontWeight: 'bold' },
    success: { color: '#16a34a' },
    error: { color: '#dc2626' },
    logoutContainer: {
        padding: 16,
        backgroundColor: 'white',
        borderTopWidth: 1,
        borderTopColor: '#e2e8f0'
    },
    logoutBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 14,
        borderRadius: 8,
        borderWidth: 2,
        borderColor: '#ef4444',
        backgroundColor: 'white'
    },
    logoutText: {
        color: '#ef4444',
        fontWeight: 'bold',
        fontSize: 16,
        marginLeft: 8
    },

    // Category Management Styles
    categoryHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 8
    },
    addCategoryBtn: {
        padding: 4
    },
    emptyText: {
        textAlign: 'center',
        color: '#94a3b8',
        fontStyle: 'italic',
        marginVertical: 20
    },
    categoryItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 12,
        borderBottomWidth: 1,
        borderBottomColor: '#f1f5f9'
    },
    categoryName: {
        fontSize: 16,
        color: '#334155',
        flex: 1
    },
    categoryActions: {
        flexDirection: 'row',
        gap: 12
    },
    iconBtn: {
        padding: 4
    },

    // Modal Styles
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'flex-end'
    },
    modalContent: {
        backgroundColor: 'white',
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        padding: 20,
        maxHeight: '60%'
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20
    },
    modalTitle: {
        fontSize: 20,
        fontWeight: 'bold'
    }
});
