import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Image, Modal, TextInput, ScrollView, Alert, Switch } from 'react-native';
import { supabase } from '../../../src/lib/supabase';
import { Ionicons } from '@expo/vector-icons';

export default function AdminProducts() {
    const [products, setProducts] = useState([]);
    const [modalVisible, setModalVisible] = useState(false);
    const [editingProduct, setEditingProduct] = useState(null);
    const [form, setForm] = useState({ name: '', description: '', category: '', price: '', image_url: '', is_available: true });

    const fetchProducts = async () => {
        const { data, error } = await supabase.from('products').select('*').order('created_at', { ascending: false });
        if (!error) setProducts(data || []);
    };

    useEffect(() => {
        fetchProducts();
    }, []);

    const openEdit = (product) => {
        setEditingProduct(product);
        setForm({
            name: product.name,
            description: product.description,
            category: product.category,
            price: String(product.price),
            image_url: product.image_url,
            is_available: product.is_available
        });
        setModalVisible(true);
    };

    const openAdd = () => {
        setEditingProduct(null);
        setForm({ name: '', description: '', category: '', price: '', image_url: '', is_available: true });
        setModalVisible(true);
    };

    const saveProduct = async () => {
        if (!form.name || !form.price) return Alert.alert('Missing Fields', 'Name and Price are required.');
        const payload = { ...form, price: parseFloat(form.price) };

        try {
            if (editingProduct) {
                await supabase.from('products').update(payload).eq('id', editingProduct.id);
            } else {
                await supabase.from('products').insert([payload]);
            }
            setModalVisible(false);
            fetchProducts();
        } catch (error) {
            Alert.alert('Error', 'Failed to save');
        }
    };

    const deleteProduct = async (id) => {
        Alert.alert('Delete', 'Are you sure?', [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Delete',
                style: 'destructive',
                onPress: async () => {
                    await supabase.from('products').delete().eq('id', id);
                    fetchProducts();
                }
            }
        ]);
    };

    return (
        <View style={styles.container}>
            <TouchableOpacity style={styles.addBtn} onPress={openAdd}>
                <Ionicons name="add" size={24} color="white" />
                <Text style={styles.addText}>Add Product</Text>
            </TouchableOpacity>

            <FlatList
                data={products}
                keyExtractor={p => p.id}
                contentContainerStyle={{ padding: 16 }}
                renderItem={({ item }) => (
                    <View style={styles.card}>
                        <Image source={{ uri: item.image_url || 'https://via.placeholder.com/100' }} style={styles.img} />
                        <View style={{ flex: 1, paddingHorizontal: 12 }}>
                            <Text style={styles.name}>{item.name}</Text>
                            <Text style={styles.price}>₹{item.price}</Text>
                            <Text style={[styles.status, { color: item.is_available ? 'green' : 'red' }]}>
                                {item.is_available ? 'In Stock' : 'Out of Stock'}
                            </Text>
                        </View>
                        <View>
                            <TouchableOpacity onPress={() => openEdit(item)}><Ionicons name="pencil" size={20} color="#475569" /></TouchableOpacity>
                            <TouchableOpacity onPress={() => deleteProduct(item.id)} style={{ marginTop: 12 }}><Ionicons name="trash" size={20} color="#ef4444" /></TouchableOpacity>
                        </View>
                    </View>
                )}
            />

            <Modal visible={modalVisible} animationType="slide">
                <View style={styles.modal}>
                    <View style={styles.modalHeader}>
                        <Text style={styles.modalTitle}>{editingProduct ? 'Edit Product' : 'New Product'}</Text>
                        <TouchableOpacity onPress={() => setModalVisible(false)}><Ionicons name="close" size={24} /></TouchableOpacity>
                    </View>
                    <ScrollView style={{ padding: 20 }}>
                        <Text style={styles.label}>Name</Text>
                        <TextInput style={styles.input} value={form.name} onChangeText={t => setForm({ ...form, name: t })} />

                        <Text style={styles.label}>Price</Text>
                        <TextInput style={styles.input} value={form.price} keyboardType="numeric" onChangeText={t => setForm({ ...form, price: t })} />

                        <Text style={styles.label}>Category</Text>
                        <TextInput style={styles.input} value={form.category} onChangeText={t => setForm({ ...form, category: t })} />

                        <Text style={styles.label}>Image URL</Text>
                        <TextInput style={styles.input} value={form.image_url} onChangeText={t => setForm({ ...form, image_url: t })} />

                        <View style={styles.switchRow}>
                            <Text style={styles.label}>Available</Text>
                            <Switch value={form.is_available} onValueChange={v => setForm({ ...form, is_available: v })} />
                        </View>

                        <TouchableOpacity style={styles.saveBtn} onPress={saveProduct}>
                            <Text style={styles.saveText}>Save Product</Text>
                        </TouchableOpacity>
                    </ScrollView>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f8fafc' },
    addBtn: { flexDirection: 'row', backgroundColor: '#dc2626', margin: 16, padding: 16, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
    addText: { color: 'white', fontWeight: 'bold', marginLeft: 8 },
    card: { flexDirection: 'row', backgroundColor: 'white', marginBottom: 10, padding: 12, borderRadius: 12, alignItems: 'center' },
    img: { width: 60, height: 60, borderRadius: 8, backgroundColor: '#eee' },
    name: { fontWeight: 'bold', fontSize: 16 },
    price: { color: '#dc2626', fontWeight: 'bold' },
    status: { fontSize: 12, marginTop: 4 },
    modal: { flex: 1, backgroundColor: 'white' },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', padding: 20, borderBottomWidth: 1, borderBottomColor: '#eee', marginTop: 40 },
    modalTitle: { fontSize: 20, fontWeight: 'bold' },
    label: { color: '#64748b', fontSize: 12, marginBottom: 4, marginTop: 12 },
    input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, padding: 12, fontSize: 16 },
    switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 16 },
    saveBtn: { backgroundColor: '#dc2626', padding: 16, borderRadius: 12, marginTop: 32, alignItems: 'center', marginBottom: 40 },
    saveText: { color: 'white', fontWeight: 'bold', fontSize: 16 }
});

