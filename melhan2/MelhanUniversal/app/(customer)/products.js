import React, { useState, useEffect, useCallback } from 'react';
import {
    View, Text, StyleSheet, TextInput, TouchableOpacity,
    Image, FlatList, Dimensions, ActivityIndicator, Alert, StatusBar, ScrollView, RefreshControl
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';
import { useCart } from '../../src/context/CartContext';
import { supabase } from '../../src/lib/supabase';

const { width } = Dimensions.get('window');

const FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1607623814075-e51df1bdc82f?ixlib=rb-1.2.1&auto=format&fit=crop&w=600&q=80';

const CATEGORY_IMAGE_MAP = {
    'Premium Cuts': 'https://images.unsplash.com/photo-1607623814075-e51df1bdc82f?ixlib=rb-1.2.1&auto=format&fit=crop&w=600&q=80',
    'Minced': 'https://images.unsplash.com/photo-1607623814075-e51df1bdc82f?ixlib=rb-1.2.1&auto=format&fit=crop&w=600&q=80',
    'Bone-in': 'https://images.unsplash.com/photo-1544025162-d76694265947?ixlib=rb-1.2.1&auto=format&fit=crop&w=600&q=80',
    'Regular Cuts': 'https://images.unsplash.com/photo-1544025162-d76694265947?ixlib=rb-1.2.1&auto=format&fit=crop&w=600&q=80',
    'Processed': 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?ixlib=rb-1.2.1&auto=format&fit=crop&w=600&q=80',
    'Offal': 'https://images.unsplash.com/photo-1544025162-d76694265947?ixlib=rb-1.2.1&auto=format&fit=crop&w=600&q=80',
};

export default function ProductsPage() {
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('');
    const [categories, setCategories] = useState(['All Products']);
    const [productsError, setProductsError] = useState('');
    // Track selected variation per product: { [productId]: variationObj }
    const [selectedVariations, setSelectedVariations] = useState({});
    const [addingToCart, setAddingToCart] = useState({});

    const { user } = useAuth();
    const { addToCart, cartItems } = useCart();
    const router = useRouter();

    const cartCount = cartItems?.reduce((sum, i) => sum + i.quantity, 0) || 0;

    const fetchProducts = useCallback(async () => {
        setLoading(true);
        setProductsError('');
        try {
            let query = supabase
                .from('products')
                .select('*, variations:product_variations(*)')
                .eq('is_available', true); // Only active products

            if (searchTerm) {
                query = query.or(`name.ilike.%${searchTerm}%,description.ilike.%${searchTerm}%`);
            }
            if (selectedCategory && selectedCategory !== 'All Products') {
                query = query.eq('category', selectedCategory);
            }
            query = query.order('created_at', { ascending: false });

            const { data, error } = await query;
            if (error) throw error;

            const productsList = data || [];
            setProducts(productsList);

            // Auto-select first (cheapest) variation for each product
            const defaults = {};
            productsList.forEach(p => {
                if (p.variations && p.variations.length > 0) {
                    const inStock = p.variations.filter(v => v.stock_quantity > 0);
                    defaults[p.id] = inStock.length > 0 ? inStock[0] : p.variations[0];
                }
            });
            setSelectedVariations(prev => ({ ...defaults, ...prev }));

            if (!selectedCategory && !searchTerm) {
                if (productsList.length > 0) {
                    const uniqueCategories = [...new Set(productsList.map(p => p.category).filter(Boolean))];
                    setCategories(['All Products', ...uniqueCategories]);
                }
            }
        } catch (error) {
            console.error('Failed to fetch products:', error);
            setProductsError('Failed to load products. Please check your connection.');
        } finally {
            setLoading(false);
        }
    }, [searchTerm, selectedCategory]);

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        await fetchProducts();
        setRefreshing(false);
    }, [fetchProducts]);

    useFocusEffect(
        useCallback(() => {
            fetchProducts();
        }, [fetchProducts])
    );

    const getProductImage = (product) => {
        if (product.image_url && product.image_url.trim() !== '') return product.image_url;
        return CATEGORY_IMAGE_MAP[product.category] || FALLBACK_IMAGE;
    };

    const handleAddToCart = async (product) => {
        if (!user) {
            Alert.alert('Login Required', 'Please login to add items to cart', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Login', onPress: () => router.push('/(auth)/login') }
            ]);
            return;
        }

        const selectedVar = selectedVariations[product.id];
        if (!selectedVar) {
            Alert.alert('Select Size', 'Please select a weight/size option first.');
            return;
        }
        if (selectedVar.stock_quantity <= 0) {
            Alert.alert('Out of Stock', 'This size is currently out of stock. Please choose another.');
            return;
        }

        setAddingToCart(prev => ({ ...prev, [product.id]: true }));
        try {
            const success = await addToCart(selectedVar.id, 1);
            if (success) {
                Alert.alert(
                    'Added to Cart! 🛒',
                    `${product.name} (${selectedVar.weight}) — ₹${selectedVar.price}`,
                    [
                        { text: 'Keep Shopping', style: 'cancel' },
                        { text: 'Go to Cart', onPress: () => router.push('/(customer)/cart') }
                    ]
                );
            }
        } finally {
            setAddingToCart(prev => ({ ...prev, [product.id]: false }));
        }
    };

    const formatPrice = (price) => `₹${parseFloat(price).toFixed(0)}`;

    const ProductImage = ({ uri }) => {
        const [imgLoading, setImgLoading] = useState(true);
        const [imgError, setImgError] = useState(false);
        return (
            <View style={styles.productImageWrapper}>
                <Image
                    source={{ uri: imgError ? FALLBACK_IMAGE : uri }}
                    style={styles.productImg}
                    onLoadEnd={() => setImgLoading(false)}
                    onError={() => { setImgError(true); setImgLoading(false); }}
                />
                {imgLoading && (
                    <View style={styles.imageLoader}>
                        <ActivityIndicator color="#dc2626" />
                    </View>
                )}
            </View>
        );
    };

    const renderProductItem = ({ item }) => {
        const hasVariations = item.variations && item.variations.length > 0;
        const selectedVar = selectedVariations[item.id];
        const inStockVariations = hasVariations ? item.variations.filter(v => v.stock_quantity > 0) : [];
        const isInStock = inStockVariations.length > 0;
        const isAdding = addingToCart[item.id];

        return (
            <View style={styles.productCard}>
                <ProductImage uri={getProductImage(item)} />

                {/* Stock badge */}
                <View style={[styles.stockBadge, isInStock ? styles.inStockBadge : styles.outStockBadge]}>
                    <Text style={styles.stockBadgeText}>{isInStock ? 'In Stock' : 'Out of Stock'}</Text>
                </View>

                {/* Category */}
                {item.category && (
                    <View style={styles.categoryBadge}>
                        <Text style={styles.categoryBadgeText}>{item.category}</Text>
                    </View>
                )}

                <View style={styles.productContent}>
                    <Text style={styles.productName} numberOfLines={1}>{item.name}</Text>
                    {item.description ? (
                        <Text style={styles.productDescription} numberOfLines={1}>{item.description}</Text>
                    ) : null}

                    {hasVariations ? (
                        <>
                            {/* Weight / Size selector chips */}
                            <Text style={styles.sizeLabel}>Select Size:</Text>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false}
                                style={styles.weightChipsScroll} contentContainerStyle={styles.weightChipsContent}>
                                {item.variations.map(v => {
                                    const isSelected = selectedVar?.id === v.id;
                                    const outOfStock = v.stock_quantity <= 0;
                                    return (
                                        <TouchableOpacity
                                            key={v.id}
                                            style={[
                                                styles.weightChip,
                                                isSelected && styles.weightChipSelected,
                                                outOfStock && styles.weightChipOutOfStock,
                                            ]}
                                            onPress={() => {
                                                if (!outOfStock) {
                                                    setSelectedVariations(prev => ({ ...prev, [item.id]: v }));
                                                }
                                            }}
                                            activeOpacity={outOfStock ? 1 : 0.7}
                                        >
                                            <Text style={[
                                                styles.weightChipText,
                                                isSelected && styles.weightChipTextSelected,
                                                outOfStock && styles.weightChipTextOOS,
                                            ]}>
                                                {v.weight}
                                            </Text>
                                            {outOfStock && (
                                                <Text style={styles.weightChipOOSBadge}>OOS</Text>
                                            )}
                                        </TouchableOpacity>
                                    );
                                })}
                            </ScrollView>

                            {/* Price display for selected variation */}
                            <View style={styles.priceAddRow}>
                                <View>
                                    {selectedVar ? (
                                        <>
                                            <Text style={styles.selectedPrice}>{formatPrice(selectedVar.price)}</Text>
                                            <Text style={styles.selectedWeight}>{selectedVar.weight}</Text>
                                        </>
                                    ) : (
                                        <Text style={styles.selectPrompt}>↑ Pick a size</Text>
                                    )}
                                </View>

                                <TouchableOpacity
                                    style={[
                                        styles.addToCartBtn,
                                        (!selectedVar || selectedVar.stock_quantity <= 0 || isAdding) && styles.addToCartBtnDisabled
                                    ]}
                                    onPress={() => handleAddToCart(item)}
                                    disabled={!selectedVar || selectedVar.stock_quantity <= 0 || isAdding}
                                    activeOpacity={0.8}
                                >
                                    {isAdding
                                        ? <ActivityIndicator size="small" color="white" />
                                        : <Text style={styles.addToCartBtnText}>+ Add</Text>
                                    }
                                </TouchableOpacity>
                            </View>
                        </>
                    ) : (
                        // No variations set up — show flat price & prompt admin
                        <View style={styles.noVariationBox}>
                            <Text style={styles.noVariationText}>
                                ₹{item.price || 0}  ·  Contact admin for sizes
                            </Text>
                        </View>
                    )}
                </View>
            </View>
        );
    };

    return (
        <View style={styles.container}>
            <StatusBar barStyle="dark-content" backgroundColor="#fff" />

            {/* Header */}
            <View style={styles.header}>
                <View>
                    <Text style={styles.headerTitle}>Products</Text>
                    <Text style={styles.headerSubtitle}>
                        {loading ? 'Loading...' : `${products.length} items available`}
                    </Text>
                </View>
                <TouchableOpacity style={styles.cartBtn} onPress={() => router.push('/(customer)/cart')}>
                    <Ionicons name="cart-outline" size={24} color="#dc2626" />
                    {cartCount > 0 && (
                        <View style={styles.cartBadge}>
                            <Text style={styles.cartBadgeText}>{cartCount}</Text>
                        </View>
                    )}
                </TouchableOpacity>
            </View>

            {/* Search */}
            <View style={styles.searchContainer}>
                <Ionicons name="search-outline" size={18} color="#94a3b8" style={{ marginRight: 8 }} />
                <TextInput
                    style={styles.searchInput}
                    placeholder="Search products..."
                    value={searchTerm}
                    onChangeText={setSearchTerm}
                    placeholderTextColor="#94a3b8"
                />
                {searchTerm ? (
                    <TouchableOpacity onPress={() => setSearchTerm('')}>
                        <Ionicons name="close-circle" size={18} color="#94a3b8" />
                    </TouchableOpacity>
                ) : null}
            </View>

            {/* Category Filter */}
            <View style={styles.categoryFilterContainer}>
                <FlatList
                    horizontal showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.categoryFilterScroll}
                    data={categories}
                    keyExtractor={c => c}
                    renderItem={({ item: category }) => {
                        const isActive = selectedCategory === (category === 'All Products' ? '' : category);
                        return (
                            <TouchableOpacity
                                style={[styles.categoryChip, isActive && styles.categoryChipActive]}
                                onPress={() => setSelectedCategory(category === 'All Products' ? '' : category)}
                            >
                                <Text style={[styles.categoryChipText, isActive && styles.categoryChipTextActive]}>
                                    {category}
                                </Text>
                            </TouchableOpacity>
                        );
                    }}
                />
            </View>

            {productsError ? (
                <View style={styles.errorBox}>
                    <Text style={styles.errorText}>{productsError}</Text>
                    <TouchableOpacity onPress={fetchProducts}>
                        <Text style={styles.retryText}>Retry</Text>
                    </TouchableOpacity>
                </View>
            ) : null}

            {loading ? (
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color="#dc2626" />
                    <Text style={styles.loadingText}>Loading products...</Text>
                </View>
            ) : (
                <FlatList
                    data={products}
                    keyExtractor={item => item.id.toString()}
                    renderItem={renderProductItem}
                    numColumns={2}
                    columnWrapperStyle={styles.columnWrapper}
                    contentContainerStyle={styles.productsGrid}
                    showsVerticalScrollIndicator={false}
                    refreshControl={
                        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#dc2626"]} />
                    }
                    ListEmptyComponent={
                        <View style={styles.emptyState}>
                            <Text style={styles.emptyIcon}>🥩</Text>
                            <Text style={styles.emptyTitle}>No products found</Text>
                            <Text style={styles.emptyDesc}>Try adjusting filters</Text>
                            <TouchableOpacity style={styles.clearBtn}
                                onPress={() => { setSearchTerm(''); setSelectedCategory(''); }}>
                                <Text style={styles.clearBtnText}>Clear Filters</Text>
                            </TouchableOpacity>
                        </View>
                    }
                />
            )}
        </View>
    );
}

const CARD_WIDTH = (width - 48) / 2;

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f8fafc' },

    header: {
        backgroundColor: 'white', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16,
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
        borderBottomWidth: 1, borderBottomColor: '#f1f5f9',
    },
    headerTitle: { fontSize: 22, fontWeight: '800', color: '#0f172a' },
    headerSubtitle: { color: '#64748b', fontSize: 12, marginTop: 2 },
    cartBtn: { padding: 8, backgroundColor: '#fef2f2', borderRadius: 10, position: 'relative' },
    cartBadge: {
        position: 'absolute', top: -4, right: -4,
        backgroundColor: '#dc2626', width: 16, height: 16, borderRadius: 8,
        justifyContent: 'center', alignItems: 'center',
    },
    cartBadgeText: { color: 'white', fontSize: 9, fontWeight: 'bold' },

    searchContainer: {
        flexDirection: 'row', alignItems: 'center', backgroundColor: 'white',
        marginHorizontal: 16, marginTop: 12, marginBottom: 8, borderRadius: 12,
        paddingHorizontal: 14, height: 46, borderWidth: 1, borderColor: '#e2e8f0',
    },
    searchInput: { flex: 1, fontSize: 14, color: '#0f172a' },

    categoryFilterContainer: { paddingBottom: 8 },
    categoryFilterScroll: { paddingHorizontal: 16, gap: 8 },
    categoryChip: {
        paddingVertical: 7, paddingHorizontal: 14, backgroundColor: 'white',
        borderWidth: 1.5, borderColor: '#e2e8f0', borderRadius: 20,
    },
    categoryChipActive: { backgroundColor: '#dc2626', borderColor: '#dc2626' },
    categoryChipText: { fontSize: 13, fontWeight: '600', color: '#475569' },
    categoryChipTextActive: { color: 'white' },

    errorBox: {
        backgroundColor: '#fee2e2', marginHorizontal: 16, marginBottom: 8,
        padding: 12, borderRadius: 10, flexDirection: 'row', justifyContent: 'space-between',
    },
    errorText: { color: '#dc2626', flex: 1, fontSize: 13 },
    retryText: { color: '#dc2626', fontWeight: '700' },

    productsGrid: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 100 },
    columnWrapper: { justifyContent: 'space-between', marginBottom: 14 },

    productCard: {
        backgroundColor: 'white', borderRadius: 14, overflow: 'hidden',
        width: CARD_WIDTH, position: 'relative',
        shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.07, shadowRadius: 6, elevation: 2,
    },
    productImageWrapper: { height: CARD_WIDTH * 0.78, backgroundColor: '#f1f5f9', position: 'relative' },
    productImg: { width: '100%', height: '100%', resizeMode: 'cover' },
    imageLoader: {
        position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
        justifyContent: 'center', alignItems: 'center', backgroundColor: '#f1f5f9',
    },

    categoryBadge: {
        position: 'absolute', top: 6, right: 6, backgroundColor: 'rgba(255,255,255,0.92)',
        paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8,
    },
    categoryBadgeText: { fontSize: 9, fontWeight: '700', color: '#0f172a' },
    stockBadge: {
        position: 'absolute', top: 6, left: 6, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8,
    },
    inStockBadge: { backgroundColor: '#16a34a' },
    outStockBadge: { backgroundColor: '#dc2626' },
    stockBadgeText: { color: 'white', fontSize: 9, fontWeight: '700' },

    productContent: { padding: 10 },
    productName: { fontSize: 13, fontWeight: '700', color: '#0f172a', marginBottom: 2 },
    productDescription: { fontSize: 10, color: '#64748b', marginBottom: 4 },

    // Size selector
    sizeLabel: { fontSize: 10, color: '#94a3b8', fontWeight: '600', marginBottom: 4, marginTop: 2 },
    weightChipsScroll: { marginBottom: 8 },
    weightChipsContent: { gap: 5, paddingBottom: 2 },
    weightChip: {
        paddingHorizontal: 8, paddingVertical: 5, borderRadius: 10,
        backgroundColor: '#f1f5f9', borderWidth: 1.5, borderColor: '#e2e8f0',
        flexDirection: 'row', alignItems: 'center', gap: 3,
    },
    weightChipSelected: { backgroundColor: '#dc2626', borderColor: '#dc2626' },
    weightChipOutOfStock: { backgroundColor: '#f1f5f9', borderColor: '#f1f5f9', opacity: 0.5 },
    weightChipText: { fontSize: 11, fontWeight: '700', color: '#475569' },
    weightChipTextSelected: { color: 'white' },
    weightChipTextOOS: { color: '#94a3b8', textDecorationLine: 'line-through' },
    weightChipOOSBadge: { fontSize: 8, color: '#dc2626', fontWeight: '800' },

    // Price + Add row
    priceAddRow: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        marginTop: 4,
    },
    selectedPrice: { fontSize: 14, fontWeight: '800', color: '#dc2626' },
    selectedWeight: { fontSize: 10, color: '#94a3b8' },
    selectPrompt: { fontSize: 11, color: '#94a3b8', fontStyle: 'italic' },
    addToCartBtn: {
        backgroundColor: '#dc2626', paddingVertical: 7, paddingHorizontal: 12,
        borderRadius: 9, minWidth: 56, alignItems: 'center',
    },
    addToCartBtnDisabled: { backgroundColor: '#94a3b8' },
    addToCartBtnText: { color: 'white', fontSize: 12, fontWeight: '800' },

    noVariationBox: {
        backgroundColor: '#f8fafc', padding: 8, borderRadius: 8, marginTop: 4, alignItems: 'center',
    },
    noVariationText: { fontSize: 11, color: '#64748b', textAlign: 'center' },

    loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
    loadingText: { color: '#64748b', fontSize: 14 },
    emptyState: { alignItems: 'center', paddingTop: 60 },
    emptyIcon: { fontSize: 52, marginBottom: 12 },
    emptyTitle: { fontSize: 18, fontWeight: '700', color: '#0f172a', marginBottom: 6 },
    emptyDesc: { color: '#64748b', marginBottom: 20 },
    clearBtn: { backgroundColor: '#dc2626', paddingVertical: 10, paddingHorizontal: 24, borderRadius: 10 },
    clearBtnText: { color: 'white', fontWeight: '700' },
});
