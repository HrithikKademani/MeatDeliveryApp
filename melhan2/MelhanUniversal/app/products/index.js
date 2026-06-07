import React, { useState, useEffect } from 'react';
import {
    View, Text, StyleSheet, FlatList, Image, TouchableOpacity,
    TextInput, ActivityIndicator, useWindowDimensions, Platform, ScrollView, Alert
} from 'react-native';
import { useRouter } from 'expo-router';
import { useCart } from '../../src/context/CartContext';

// TODO: CHANGE THIS TO YOUR COMPUTER'S LOCAL IP ADDRESS
const LOCAL_IP = '192.168.18.22';

const API_BASE = Platform.OS === 'web'
    ? 'http://localhost:5000/api'
    : `http://${LOCAL_IP}:5000/api`;

export default function ProductsScreen() {
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('All');
    const [categories, setCategories] = useState(['All']);

    const { addToCart } = useCart();
    const { width } = useWindowDimensions();
    const router = useRouter();

    // Responsive Layout: 1 column on mobile, 2 on tablet/web, 3 on large web
    const numColumns = width > 1024 ? 3 : width > 600 ? 2 : 1;

    useEffect(() => {
        fetchProducts();
    }, []);

    const fetchProducts = async () => {
        try {
            const response = await fetch(`${API_BASE}/products`);
            if (response.ok) {
                const data = await response.json();
                const productList = Array.isArray(data) ? data : (data.products || []);
                setProducts(productList);

                // Extract Categories
                const uniqueCats = ['All', ...new Set(productList.map(p => p.category).filter(Boolean))];
                setCategories(uniqueCats);
            }
        } catch (error) {
            console.error('Failed to fetch products', error);
            Alert.alert('Error', 'Could not load products. Check your internet connection.');
        } finally {
            setLoading(false);
        }
    };

    const filteredProducts = products.filter(product => {
        const matchesSearch = product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            (product.description && product.description.toLowerCase().includes(searchTerm.toLowerCase()));
        const matchesCategory = selectedCategory === 'All' || product.category === selectedCategory;
        return matchesSearch && matchesCategory;
    });

    const handleAddToCart = (product, variation) => {
        addToCart(product.id, 1, variation);
    };

    const renderProductItem = ({ item }) => {
        // Determine image source (fallback if empty)
        const imageSource = item.image_url
            ? { uri: item.image_url }
            : { uri: 'https://via.placeholder.com/200?text=No+Image' }; // Fallback

        // Determine price range or single price
        const hasVariations = item.variations && item.variations.length > 0;
        const priceDisplay = hasVariations
            ? `From ₹${Math.min(...item.variations.map(v => v.price))}`
            : `₹${item.price || 0}`;

        return (
            <View style={[styles.card, { width: (width / numColumns) - 20 }]}>
                <Image source={imageSource} style={styles.cardImage} resizeMode="cover" />

                <View style={styles.cardContent}>
                    <View style={styles.cardHeader}>
                        <Text style={styles.cardTitle} numberOfLines={1}>{item.name}</Text>
                        <View style={styles.badge}>
                            <Text style={styles.badgeText}>{item.category || 'Meat'}</Text>
                        </View>
                    </View>

                    <Text style={styles.cardDescription} numberOfLines={2}>
                        {item.description || 'Premium quality beef cut.'}
                    </Text>

                    <View style={styles.divider} />

                    {/* Pricing & Add Actions */}
                    <View style={styles.cardFooter}>
                        <Text style={styles.price}>{priceDisplay}</Text>

                        {hasVariations ? (
                            // If variations, maybe show a "Select" button or list variations (simplified here to "Select")
                            <TouchableOpacity
                                style={styles.addButtonOutlined}
                                onPress={() => {
                                    // Ideally navigate to details, but for now we can just alert or pick first
                                    Alert.alert(
                                        "Select Option",
                                        "Please choose a variation:",
                                        item.variations.map(v => ({
                                            text: `${v.weight} - ₹${v.price}`,
                                            onPress: () => handleAddToCart(item, v)
                                        })).concat({ text: "Cancel", style: "cancel" })
                                    )
                                }}
                            >
                                <Text style={styles.addButtonTextOutlined}>Select Option</Text>
                            </TouchableOpacity>
                        ) : (
                            <TouchableOpacity
                                style={styles.addButton}
                                onPress={() => handleAddToCart(item, null)}
                            >
                                <Text style={styles.addButtonText}>Add +</Text>
                            </TouchableOpacity>
                        )}
                    </View>
                </View>
            </View>
        );
    };

    if (loading) {
        return <View style={styles.center}><ActivityIndicator size="large" color="#e53e3e" /></View>;
    }

    return (
        <View style={styles.container}>
            {/* Search & Filter Header */}
            <View style={styles.headerContainer}>
                <TextInput
                    style={styles.searchInput}
                    placeholder="Search for cuts (e.g., 'Ribeye')..."
                    value={searchTerm}
                    onChangeText={setSearchTerm}
                    clearButtonMode="while-editing"
                />

                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroll}>
                    {categories.map(cat => (
                        <TouchableOpacity
                            key={cat}
                            style={[styles.categoryChip, selectedCategory === cat && styles.categoryChipSelected]}
                            onPress={() => setSelectedCategory(cat)}
                        >
                            <Text style={[styles.categoryText, selectedCategory === cat && styles.categoryTextSelected]}>
                                {cat}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </ScrollView>
            </View>

            <FlatList
                key={numColumns} // Force re-render on orientation change
                data={filteredProducts}
                renderItem={renderProductItem}
                keyExtractor={item => item.id.toString()}
                numColumns={numColumns}
                contentContainerStyle={styles.listContent}
                columnWrapperStyle={numColumns > 1 ? styles.columnWrapper : undefined}
                ListEmptyComponent={
                    <View style={styles.centerText}>
                        <Text>No products found.</Text>
                    </View>
                }
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f8f9fa',
    },
    center: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    centerText: {
        padding: 20,
        alignItems: 'center',
    },
    headerContainer: {
        padding: 15,
        backgroundColor: '#fff',
        borderBottomWidth: 1,
        borderBottomColor: '#eee',
    },
    searchInput: {
        backgroundColor: '#f1f3f5',
        padding: 10,
        borderRadius: 8,
        fontSize: 16,
        marginBottom: 10,
    },
    categoryScroll: {
        flexDirection: 'row',
    },
    categoryChip: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        backgroundColor: '#f1f3f5',
        borderRadius: 20,
        marginRight: 10,
    },
    categoryChipSelected: {
        backgroundColor: '#e53e3e',
    },
    categoryText: {
        color: '#495057',
        fontWeight: '500',
    },
    categoryTextSelected: {
        color: '#fff',
    },
    listContent: {
        padding: 10,
    },
    columnWrapper: {
        justifyContent: 'space-between',
    },
    // Card Styles
    card: {
        backgroundColor: '#fff',
        borderRadius: 12,
        marginBottom: 15,
        marginHorizontal: 5,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 3,
        overflow: 'hidden',
        alignSelf: 'center', // Helps in single column
    },
    cardImage: {
        width: '100%',
        height: 150,
        backgroundColor: '#eee',
    },
    cardContent: {
        padding: 12,
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 5,
    },
    cardTitle: {
        flex: 1,
        fontSize: 16,
        fontWeight: 'bold',
        color: '#212529',
        marginRight: 5,
    },
    badge: {
        backgroundColor: '#e9ecef',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 4,
    },
    badgeText: {
        fontSize: 10,
        color: '#495057',
        textTransform: 'uppercase',
    },
    cardDescription: {
        fontSize: 12,
        color: '#868e96',
        marginBottom: 10,
        height: 32, // Fixed height for 2 lines approx
    },
    divider: {
        height: 1,
        backgroundColor: '#f1f3f5',
        marginBottom: 10,
    },
    cardFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    price: {
        fontSize: 16,
        fontWeight: '800',
        color: '#e53e3e',
    },
    addButton: {
        backgroundColor: '#e53e3e',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 6,
    },
    addButtonText: {
        color: '#fff',
        fontWeight: 'bold',
        fontSize: 12,
    },
    addButtonOutlined: {
        borderWidth: 1,
        borderColor: '#e53e3e',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 6,
    },
    addButtonTextOutlined: {
        color: '#e53e3e',
        fontWeight: 'bold',
        fontSize: 12,
    }
});
