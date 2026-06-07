import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator, Alert, TouchableOpacity } from 'react-native';
import { supabase } from '../../../src/lib/supabase';
import { Ionicons } from '@expo/vector-icons';

export default function AdminContacts() {
    const [messages, setMessages] = useState([]);
    const [loading, setLoading] = useState(true);

    const fetchMessages = async () => {
        setLoading(true);
        try {
            const { data, error } = await supabase
                .from('contacts') // Assuming table name
                .select('*')
                .order('created_at', { ascending: false });

            if (error) {
                // If table doesn't exist, handle gracefully
                console.warn("Contacts table access error:", error);
            } else {
                setMessages(data || []);
            }
        } catch (err) {
            console.error('Fetch contacts error:', err);
        } finally {
            setLoading(false);
        }
    };

    const deleteMessage = async (id) => {
        Alert.alert('Delete', 'Delete this message?', [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Delete',
                style: 'destructive',
                onPress: async () => {
                    await supabase.from('contacts').delete().eq('id', id);
                    fetchMessages();
                }
            }
        ]);
    };

    useEffect(() => {
        fetchMessages();
    }, []);

    const renderItem = ({ item }) => (
        <View style={styles.card}>
            <View style={styles.header}>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.date}>{new Date(item.created_at).toLocaleDateString()}</Text>
            </View>
            <Text style={styles.email}>{item.email}</Text>
            <Text style={styles.message}>{item.message}</Text>
            <TouchableOpacity onPress={() => deleteMessage(item.id)} style={styles.delBtn}>
                <Ionicons name="trash" size={18} color="#ef4444" />
                <Text style={styles.delText}>Delete</Text>
            </TouchableOpacity>
        </View>
    );

    return (
        <View style={styles.container}>
            <Text style={styles.title}>User Messages</Text>
            {loading ? <ActivityIndicator size="large" color="#dc2626" /> : (
                <FlatList
                    data={messages}
                    keyExtractor={item => item.id}
                    renderItem={renderItem}
                    ListEmptyComponent={<Text style={styles.empty}>No messages found.</Text>}
                    contentContainerStyle={{ paddingBottom: 20 }}
                />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f8fafc', padding: 16 },
    title: { fontSize: 24, fontWeight: 'bold', marginBottom: 16, color: '#0f172a' },
    card: { backgroundColor: 'white', padding: 16, borderRadius: 12, marginBottom: 12, elevation: 1 },
    header: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
    name: { fontWeight: 'bold', fontSize: 16 },
    date: { color: '#94a3b8', fontSize: 12 },
    email: { color: '#64748b', fontSize: 14, marginBottom: 8 },
    message: { color: '#334155', fontSize: 14, marginBottom: 12 },
    delBtn: { flexDirection: 'row', alignItems: 'center' },
    delText: { color: '#ef4444', fontWeight: 'bold', marginLeft: 4, fontSize: 12 },
    empty: { textAlign: 'center', marginTop: 20, color: '#94a3b8' }
});

