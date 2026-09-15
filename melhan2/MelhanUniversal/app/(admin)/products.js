import React, { useState, useEffect } from 'react';
import {
    View, Text, StyleSheet, FlatList, TouchableOpacity, Image,
    Modal, TextInput, ScrollView, Alert, Switch, ActivityIndicator
} from 'react-native';
import { supabase } from '../../src/lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Picker } from '@react-native-picker/picker';

const PRESET_WEIGHTS = ['250g', '500g', '1 kg', '1.5 kg', '2 kg', '3 kg', '5 kg'];

const emptyVariation = () => ({ weight: '', price: '', stock_quantity: '10', id: null });

export default function AdminProducts() {
    const [products, setProducts] = useState([]);
    const [categories, setCategories] = useState([]);
    const [modalVisible, setModalVisible] = useState(false);
    const [editingProduct, setEditingProduct] = useState(null);
    const [uploading, setUploading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [activeFilter, setActiveFilter] = useState('all');
    const [form, setForm] = useState({
        name: '', description: '', category_id: '', image_url: '',
        is_available: true, manual_category: ''
    });
    const [variations, setVariations] = useState([emptyVariation()]);

    const fetchCategories = async () => {
        try {
            const { data } = await supabase.from('products').select('category').not('category', 'is', null);
            let uniqueNames = [];
            if (data) uniqueNames = [...new Set(data.map(p => p.category).filter(Boolean))].sort();
            if (uniqueNames.length === 0)
                uniqueNames = ['Premium Cuts', 'Minced', 'Bone-in', 'Regular Cuts', 'Processed', 'Offal'].sort();
            setCategories(uniqueNames.map(name => ({ id: name, name })));
        } catch (e) { console.error('Category fetch error:', e); }
    };

    const fetchProducts = async () => {
        try {
            const { data, error } = await supabase.from('products').select('*').order('created_at', { ascending: false });
            if (error) throw error;
            setProducts(data || []);
        } catch (e) {
            setProducts([]);
        }
    };

    const toggleAvailability = async (id, currentVal) => {
        try {
            await supabase.from('products').update({ is_available: !currentVal }).eq('id', id);
            setProducts(prev => prev.map(p => p.id === id ? { ...p, is_available: !currentVal } : p));
        } catch (e) {
            Alert.alert('Error', 'Failed to update product status');
        }
    };

    const filteredProducts = products.filter(p => {
        if (activeFilter === 'active') return p.is_available;
        if (activeFilter === 'inactive') return !p.is_available;
        return true;
    });

    useEffect(() => { fetchProducts(); fetchCategories(); }, []);

    const convertDriveLink = (url) => {
        if (!url || !url.includes('drive.google.com')) return url;
        const match = url.match(/\/d\/([^/]+)\//);
        return match?.[1] ? `https://drive.google.com/uc?export=view&id=${match[1]}` : url;
    };

    const pickImage = async () => {
        try {
            // Must request permission first — without this the picker fails silently
            const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert(
                    'Permission Required',
                    'Please allow photo library access in your device Settings to upload a product image.'
                );
                return;
            }
            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ImagePicker.MediaTypeOptions.Images, // ← correct API for v16
                allowsEditing: true,
                quality: 0.8,
                aspect: [4, 3],
            });
            if (!result.canceled && result.assets?.length > 0) {
                uploadImage(result.assets[0].uri);
            }
        } catch (e) {
            console.error('Image picker error:', e);
            Alert.alert('Error', 'Could not open gallery: ' + (e.message || 'Unknown error'));
        }
    };


    const uploadImage = async (uri) => {
        setUploading(true);
        try {
            const fileExt = uri.split('.').pop();
            const fileName = `${Date.now()}.${fileExt}`;
            const filePath = `product-images/${fileName}`;
            const formData = new FormData();
            formData.append('file', { uri, name: fileName, type: `image/${fileExt}` });
            const { error } = await supabase.storage.from('product-images').upload(filePath, formData);
            if (error) throw error;
            const { data: { publicUrl } } = supabase.storage.from('product-images').getPublicUrl(filePath);
            setForm(prev => ({ ...prev, image_url: publicUrl }));
            Alert.alert('Success', 'Image uploaded!');
        } catch (error) {
            Alert.alert('Upload Error', error.message);
        } finally {
            setUploading(false);
        }
    };

    const openEdit = async (product) => {
        setEditingProduct(product);
        setForm({
            name: product.name,
            description: product.description || '',
            category_id: product.category || '',
            image_url: product.image_url || '',
            is_available: product.is_available,
            manual_category: ''
        });
        // Load existing variations
        const { data: existingVars } = await supabase
            .from('product_variations')
            .select('*')
            .eq('product_id', product.id)
            .order('price', { ascending: true });
        if (existingVars && existingVars.length > 0) {
            setVariations(existingVars.map(v => ({
                id: v.id,
                weight: v.weight || '',
                price: String(v.price || ''),
                stock_quantity: String(v.stock_quantity || '10'),
            })));
        } else {
            setVariations([emptyVariation()]);
        }
        setModalVisible(true);
    };

    const openAdd = () => {
        setEditingProduct(null);
        setForm({ name: '', description: '', category_id: '', image_url: '', is_available: true, manual_category: '' });
        setVariations([emptyVariation()]);
        setModalVisible(true);
    };

    // Variation row helpers
    const addVariationRow = () => setVariations(prev => [...prev, emptyVariation()]);
    const removeVariationRow = (idx) => {
        if (variations.length === 1) return Alert.alert('At least one variation is required');
        setVariations(prev => prev.filter((_, i) => i !== idx));
    };
    const updateVariation = (idx, field, value) => {
        setVariations(prev => prev.map((v, i) => i === idx ? { ...v, [field]: value } : v));
    };

    const saveProduct = async () => {
        const finalCategory = (form.category_id === 'other' || !form.category_id)
            ? form.manual_category : form.category_id;

        if (!form.name || !finalCategory) {
            return Alert.alert('Missing Fields', 'Name and Category are required.');
        }
        // Validate variations
        const validVariations = variations.filter(v => v.weight.trim() && v.price.trim());
        if (validVariations.length === 0) {
            return Alert.alert('Missing Variations', 'Add at least one weight/size option with a price.');
        }

        setSaving(true);
        try {
            const finalImageUrl = convertDriveLink(form.image_url);
            // Use lowest variation price as the product base price
            const basePrice = Math.min(...validVariations.map(v => parseFloat(v.price) || 0));

            const payload = {
                name: form.name,
                description: form.description,
                price: basePrice,
                image_url: finalImageUrl,
                is_available: form.is_available,
                category: finalCategory
            };

            let productId = editingProduct?.id;

            if (editingProduct) {
                const { error } = await supabase.from('products').update(payload).eq('id', productId);
                if (error) throw error;

                // Get existing variations to find which ones were deleted
                const { data: existingVars } = await supabase.from('product_variations').select('id').eq('product_id', productId);
                
                const keptVarIds = validVariations.filter(v => v.id).map(v => v.id);
                const varsToDelete = (existingVars || []).filter(v => !keptVarIds.includes(v.id)).map(v => v.id);

                if (varsToDelete.length > 0) {
                    // Safe delete: clear from cart/order_items first
                    await supabase.from('cart').delete().in('variation_id', varsToDelete);
                    await supabase.from('order_items').update({ variation_id: null }).in('variation_id', varsToDelete);
                    await supabase.from('product_variations').delete().in('id', varsToDelete);
                }

                // Update existing variations
                const varsToUpdate = validVariations.filter(v => v.id);
                for (const v of varsToUpdate) {
                    await supabase.from('product_variations').update({
                        weight: v.weight.trim(),
                        price: parseFloat(v.price),
                        stock_quantity: parseInt(v.stock_quantity) || 10,
                    }).eq('id', v.id);
                }

                // Insert new variations
                const newVars = validVariations.filter(v => !v.id).map(v => ({
                    product_id: productId,
                    weight: v.weight.trim(),
                    price: parseFloat(v.price),
                    stock_quantity: parseInt(v.stock_quantity) || 10,
                }));
                if (newVars.length > 0) {
                    const { error: insErr } = await supabase.from('product_variations').insert(newVars);
                    if (insErr) throw insErr;
                }

            } else {
                const { data, error } = await supabase.from('products').insert([payload]).select().single();
                if (error) throw error;
                productId = data.id;

                // Insert all variations for new product
                const varPayload = validVariations.map(v => ({
                    product_id: productId,
                    weight: v.weight.trim(),
                    price: parseFloat(v.price),
                    stock_quantity: parseInt(v.stock_quantity) || 10,
                }));
                const { error: varErr } = await supabase.from('product_variations').insert(varPayload);
                if (varErr) throw varErr;
            }

            setModalVisible(false);
            fetchProducts();
            fetchCategories();
            Alert.alert('✅ Saved', `${form.name} saved with ${validVariations.length} size option(s).`);
        } catch (error) {
            Alert.alert('Error', error.message || 'Failed to save product');
        } finally {
            setSaving(false);
        }
    };

    const deleteProduct = async (id, name) => {
        Alert.alert(
            'Delete Product',
            `Delete "${name}"? Orders using this product will be preserved.`,
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete', style: 'destructive',
                    onPress: async () => {
                        try {
                            const { data: vars } = await supabase
                                .from('product_variations').select('id').eq('product_id', id);
                            if (vars?.length > 0) {
                                const varIds = vars.map(v => v.id);
                                await supabase.from('cart').delete().in('variation_id', varIds);
                                await supabase.from('order_items').update({ variation_id: null }).in('variation_id', varIds);
                                await supabase.from('product_variations').delete().eq('product_id', id);
                            }
                            const { error } = await supabase.from('products').delete().eq('id', id);
                            if (error) throw error;
                            Alert.alert('✅ Deleted', `"${name}" removed.`);
                            fetchProducts();
                        } catch (err) {
                            Alert.alert('Delete Failed', err.message || 'Could not delete. Try deactivating instead.');
                            fetchProducts();
                        }
                    }
                }
            ]
        );
    };

    return (
        <View style={styles.container}>
            <TouchableOpacity style={styles.addBtn} onPress={openAdd}>
                <Ionicons name="add" size={24} color="white" />
                <Text style={styles.addText}>Add Product</Text>
            </TouchableOpacity>

            {/* Active / Inactive Filter */}
            <View style={styles.filterRow}>
                {['all', 'active', 'inactive'].map(f => (
                    <TouchableOpacity
                        key={f}
                        style={[styles.filterChip, activeFilter === f && styles.filterChipActive]}
                        onPress={() => setActiveFilter(f)}
                    >
                        <Text style={[styles.filterChipText, activeFilter === f && styles.filterChipTextActive]}>
                            {f === 'all'
                                ? `All (${products.length})`
                                : f === 'active'
                                    ? `✅ Active (${products.filter(p => p.is_available).length})`
                                    : `❌ Inactive (${products.filter(p => !p.is_available).length})`}
                        </Text>
                    </TouchableOpacity>
                ))}
            </View>

            <FlatList
                data={filteredProducts}
                keyExtractor={p => p.id}
                contentContainerStyle={{ padding: 16 }}
                renderItem={({ item }) => (
                    <View style={[styles.card, !item.is_available && styles.cardInactive]}>
                        <Image source={{ uri: item.image_url || 'https://via.placeholder.com/100' }} style={styles.img} />
                        <View style={{ flex: 1, paddingHorizontal: 12 }}>
                            <Text style={styles.name}>{item.name}</Text>
                            <Text style={styles.price}>From ₹{item.price}</Text>
                            <Text style={styles.categoryText}>{item.category || 'No Category'}</Text>
                            <TouchableOpacity
                                style={[styles.statusBadge, item.is_available ? styles.statusActive : styles.statusInactive]}
                                onPress={() => toggleAvailability(item.id, item.is_available)}
                            >
                                <Text style={styles.statusBadgeText}>
                                    {item.is_available ? '✅ Active — tap to deactivate' : '❌ Inactive — tap to activate'}
                                </Text>
                            </TouchableOpacity>
                        </View>
                        <View style={{ gap: 12 }}>
                            <TouchableOpacity onPress={() => openEdit(item)}>
                                <Ionicons name="pencil" size={20} color="#475569" />
                            </TouchableOpacity>
                            <TouchableOpacity onPress={() => deleteProduct(item.id, item.name)}>
                                <Ionicons name="trash" size={20} color="#ef4444" />
                            </TouchableOpacity>
                        </View>
                    </View>
                )}
            />

            {/* Add / Edit Modal */}
            <Modal visible={modalVisible} animationType="slide">
                <View style={styles.modal}>
                    <View style={styles.modalHeader}>
                        <Text style={styles.modalTitle}>{editingProduct ? 'Edit Product' : 'New Product'}</Text>
                        <TouchableOpacity onPress={() => setModalVisible(false)}>
                            <Ionicons name="close" size={24} />
                        </TouchableOpacity>
                    </View>

                    <ScrollView style={{ padding: 20 }} keyboardShouldPersistTaps="handled">
                        {/* ── Basic Info ── */}
                        <Text style={styles.sectionHeader}>Basic Info</Text>

                        <Text style={styles.label}>Product Name *</Text>
                        <TextInput style={styles.input} value={form.name} placeholder="e.g. Fresh Beef Mince"
                            onChangeText={t => setForm({ ...form, name: t })} />

                        <Text style={styles.label}>Description</Text>
                        <TextInput style={[styles.input, { height: 70 }]} value={form.description}
                            placeholder="Optional description" multiline
                            onChangeText={t => setForm({ ...form, description: t })} />

                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                            <Text style={styles.label}>Category *</Text>
                            <TouchableOpacity onPress={fetchCategories} style={{ marginTop: 12 }}>
                                <Ionicons name="refresh" size={16} color="#dc2626" />
                            </TouchableOpacity>
                        </View>
                        <View style={styles.pickerContainer}>
                            <Picker
                                selectedValue={form.category_id}
                                onValueChange={v => setForm({ ...form, category_id: v, manual_category: '' })}
                                style={styles.picker}
                            >
                                <Picker.Item label="Select Category" value="" />
                                {categories.map(cat => (
                                    <Picker.Item key={cat.id} label={cat.name} value={cat.id} />
                                ))}
                                <Picker.Item label="+ Add New Category" value="other" />
                            </Picker>
                        </View>
                        {(form.category_id === 'other' || categories.length === 0) && (
                            <TextInput style={[styles.input, { marginTop: 8 }]}
                                placeholder="Type new category name"
                                value={form.manual_category}
                                onChangeText={t => setForm({ ...form, manual_category: t })} />
                        )}

                        <Text style={styles.label}>Image URL</Text>
                        <TextInput style={styles.input} value={form.image_url}
                            placeholder="Paste image URL here" onChangeText={t => setForm({ ...form, image_url: t })} />
                        <TouchableOpacity style={styles.uploadBtn} onPress={pickImage} disabled={uploading}>
                            {uploading ? <ActivityIndicator color="white" /> : (
                                <>
                                    <Ionicons name="image" size={20} color="white" />
                                    <Text style={styles.uploadText}>Upload Image</Text>
                                </>
                            )}
                        </TouchableOpacity>

                        <View style={styles.switchRow}>
                            <Text style={styles.label}>Active (visible to customers)</Text>
                            <Switch value={form.is_available} onValueChange={v => setForm({ ...form, is_available: v })} />
                        </View>

                        {/* ── Weight / Price Variations ── */}
                        <View style={styles.varSection}>
                            <Text style={styles.sectionHeader}>Weight & Price Options</Text>
                            <Text style={styles.sectionHint}>
                                Add different sizes (e.g. 500g, 1 kg, 2 kg) with their own price and stock level.
                            </Text>

                            {variations.map((v, idx) => (
                                <View key={idx} style={styles.varRow}>
                                    <View style={styles.varFields}>
                                        {/* Weight presets */}
                                        <ScrollView horizontal showsHorizontalScrollIndicator={false}
                                            style={{ marginBottom: 6 }}>
                                            {PRESET_WEIGHTS.map(w => (
                                                <TouchableOpacity
                                                    key={w}
                                                    style={[styles.presetChip, v.weight === w && styles.presetChipActive]}
                                                    onPress={() => updateVariation(idx, 'weight', w)}
                                                >
                                                    <Text style={[styles.presetChipText, v.weight === w && styles.presetChipTextActive]}>
                                                        {w}
                                                    </Text>
                                                </TouchableOpacity>
                                            ))}
                                        </ScrollView>

                                        <TextInput
                                            style={styles.varInput}
                                            placeholder="Weight / Size (e.g. 500g, 1 kg)"
                                            value={v.weight}
                                            onChangeText={t => updateVariation(idx, 'weight', t)}
                                        />
                                        <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                                            <TextInput
                                                style={[styles.varInput, { flex: 1 }]}
                                                placeholder="Price (₹)"
                                                keyboardType="numeric"
                                                value={v.price}
                                                onChangeText={t => updateVariation(idx, 'price', t)}
                                            />
                                            <TextInput
                                                style={[styles.varInput, { flex: 1 }]}
                                                placeholder="Stock qty"
                                                keyboardType="numeric"
                                                value={v.stock_quantity}
                                                onChangeText={t => updateVariation(idx, 'stock_quantity', t)}
                                            />
                                        </View>
                                    </View>
                                    <TouchableOpacity onPress={() => removeVariationRow(idx)} style={styles.varRemove}>
                                        <Ionicons name="trash-outline" size={18} color="#ef4444" />
                                    </TouchableOpacity>
                                </View>
                            ))}

                            <TouchableOpacity style={styles.addVarBtn} onPress={addVariationRow}>
                                <Ionicons name="add-circle-outline" size={18} color="#dc2626" />
                                <Text style={styles.addVarText}>Add Another Size Option</Text>
                            </TouchableOpacity>
                        </View>

                        <TouchableOpacity style={styles.saveBtn} onPress={saveProduct} disabled={saving}>
                            {saving ? <ActivityIndicator color="white" /> : (
                                <Text style={styles.saveText}>
                                    {editingProduct ? 'Update Product' : 'Save Product'}
                                </Text>
                            )}
                        </TouchableOpacity>
                    </ScrollView>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f8fafc' },
    addBtn: { flexDirection: 'row', backgroundColor: '#dc2626', margin: 16, padding: 16, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginTop: 16 },
    addText: { color: 'white', fontWeight: 'bold', marginLeft: 8 },

    filterRow: { flexDirection: 'row', paddingHorizontal: 16, paddingBottom: 12, gap: 8 },
    filterChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, backgroundColor: '#e2e8f0' },
    filterChipActive: { backgroundColor: '#dc2626' },
    filterChipText: { fontSize: 12, fontWeight: '700', color: '#475569' },
    filterChipTextActive: { color: 'white' },

    card: { flexDirection: 'row', backgroundColor: 'white', marginBottom: 10, padding: 12, borderRadius: 12, alignItems: 'center', elevation: 1 },
    cardInactive: { opacity: 0.5 },
    img: { width: 64, height: 64, borderRadius: 10, backgroundColor: '#eee' },
    name: { fontWeight: 'bold', fontSize: 15, color: '#0f172a' },
    price: { color: '#dc2626', fontWeight: '700', fontSize: 13 },
    categoryText: { fontSize: 12, color: '#64748b', marginTop: 2 },
    statusBadge: { marginTop: 6, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, alignSelf: 'flex-start' },
    statusActive: { backgroundColor: '#dcfce7' },
    statusInactive: { backgroundColor: '#fee2e2' },
    statusBadgeText: { fontSize: 10, fontWeight: '700', color: '#334155' },

    modal: { flex: 1, backgroundColor: 'white' },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: '#eee', marginTop: 40 },
    modalTitle: { fontSize: 20, fontWeight: 'bold', color: '#0f172a' },

    sectionHeader: { fontSize: 14, fontWeight: '800', color: '#0f172a', marginTop: 20, marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.5 },
    sectionHint: { fontSize: 12, color: '#64748b', marginBottom: 10 },

    label: { color: '#64748b', fontSize: 12, marginBottom: 4, marginTop: 12 },
    input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, padding: 12, fontSize: 15, backgroundColor: '#fafafa' },
    pickerContainer: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, marginTop: 4, backgroundColor: '#f9fafb' },
    picker: { height: 50 },
    uploadBtn: { flexDirection: 'row', backgroundColor: '#475569', padding: 12, borderRadius: 8, marginTop: 8, alignItems: 'center', justifyContent: 'center' },
    uploadText: { color: 'white', fontWeight: 'bold', marginLeft: 8 },
    switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, paddingVertical: 6 },

    // Variations section
    varSection: { backgroundColor: '#f8fafc', borderRadius: 12, padding: 14, marginTop: 20, borderWidth: 1, borderColor: '#e2e8f0' },
    varRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 14, backgroundColor: 'white', padding: 10, borderRadius: 10, borderWidth: 1, borderColor: '#e2e8f0' },
    varFields: { flex: 1 },
    varInput: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, padding: 10, fontSize: 14, backgroundColor: '#fafafa' },
    varRemove: { paddingLeft: 10, paddingTop: 6 },
    addVarBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderWidth: 1.5, borderColor: '#dc2626', borderRadius: 10, borderStyle: 'dashed', gap: 6, marginTop: 4 },
    addVarText: { color: '#dc2626', fontWeight: '700', fontSize: 14 },

    // Preset weight chips
    presetChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 16, backgroundColor: '#f1f5f9', marginRight: 6, borderWidth: 1, borderColor: '#e2e8f0' },
    presetChipActive: { backgroundColor: '#dc2626', borderColor: '#dc2626' },
    presetChipText: { fontSize: 11, fontWeight: '600', color: '#475569' },
    presetChipTextActive: { color: 'white' },

    saveBtn: { backgroundColor: '#dc2626', padding: 16, borderRadius: 12, marginTop: 24, alignItems: 'center', marginBottom: 50 },
    saveText: { color: 'white', fontWeight: 'bold', fontSize: 16 }
});
