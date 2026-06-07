import React, { useState, useEffect, useCallback } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity,
    Image, FlatList, Dimensions, ActivityIndicator, Alert
} from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../../../src/context/AuthContext';
import { useCart } from '../../../src/context/CartContext';
import { supabase } from '../../../src/lib/supabase'; // Direct Supabase Client

const { width } = Dimensions.get('window');

// Mock Sort Options for UI Parity
const SORT_OPTIONS = [
    { label: 'Most Popular', value: 'popular' },
    { label: 'Price: Low to High', value: 'price-low' },
    { label: 'Price: High to Low', value: 'price-high' },
    { label: 'Newest', value: 'newest' },
];

export default function ProductsPage() {
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('');
    const [categories, setCategories] = useState(['All Products']);
    const [sortBy, setSortBy] = useState('popular'); // UI State
    const [productsError, setProductsError] = useState('');

    // Auth & Navigation
    const { user } = useAuth();
    const router = useRouter();

    const fetchProducts = useCallback(async () => {
        setLoading(true);
        setProductsError('');
        try {
            console.log('Fetching Products via Supabase...');

            // Query Construction matches server.js logic
            let query = supabase
                .from('products')
                .select('*, variations:product_variations(*)');

            // Apply Filters
            if (searchTerm) {
                // ILIKE for case-insensitive search on name OR description
                query = query.or(`name.ilike.%${searchTerm}%,description.ilike.%${searchTerm}%`);
            }

            if (selectedCategory && selectedCategory !== 'All Products') {
                query = query.eq('category', selectedCategory);
            }

            // Default Sort (Parity with Server)
            query = query.order('created_at', { ascending: false }).limit(20);

            const { data, error } = await query;

            if (error) throw error;

            // Supabase returns null for empty sometimes, ensure array
            const productsList = data || [];

            setProducts(productsList);
            setProductsError('');

            // Category Extraction (Parity)
            if (productsList.length > 0) {
                const uniqueCategories = [...new Set(productsList.map(p => p.category).filter(Boolean))];
                setCategories(['All Products', ...uniqueCategories]);
            }

        } catch (error) {
            console.error('Failed to fetch products:', error);
            setProductsError('Failed to load products. Please check your connection.');
        } finally {
            setLoading(false);
        }
    }, [searchTerm, selectedCategory]);

    useEffect(() => {
        fetchProducts();
    }, [fetchProducts]);

    const { addToCart } = useCart();

    const handleAddToCart = async (variationId, productName) => {
        if (!user) {
            Alert.alert('Login Required', 'Please login to add items to cart', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Login', onPress: () => router.push('/(auth)/login') }
            ]);
            return;
        }

        const success = await addToCart(variationId, 1);
        if (success) {
            Alert.alert('Success', `Added ${productName} to cart!`, [
                { text: 'Keep Shopping', style: 'cancel' },
                { text: 'Go to Cart', onPress: () => router.push('/(customer)/cart') }
            ]);
        }
    };

    const getProductImage = (product) => {
        if (product.image_url) return product.image_url;
        // Fallbacks
        const imageMap = {
            'Premium Cuts': 'https://images.unsplash.com/photo-1607623814075-e51df1bdc82f?ixlib=rb-1.2.1&auto=format&fit=crop&w=600&q=80',
            'Minced': 'https://images.unsplash.com/photo-1607623814075-e51df1bdc82f?ixlib=rb-1.2.1&auto=format&fit=crop&w=600&q=80',
            'Bone-in': 'https://images.unsplash.com/photo-1544025162-d76694265947?ixlib=rb-1.2.1&auto=format&fit=crop&w=600&q=80',
            'Regular Cuts': 'https://images.unsplash.com/photo-1544025162-d76694265947?ixlib=rb-1.2.1&auto=format&fit=crop&w=600&q=80',
            'Processed': 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?ixlib=rb-1.2.1&auto=format&fit=crop&w=600&q=80',
            'Offal': 'https://images.unsplash.com/photo-1544025162-d76694265947?ixlib=rb-1.2.1&auto=format&fit=crop&w=600&q=80'
        };
        return imageMap[product.category] || 'https://images.unsplash.com/photo-1607623814075-e51df1bdc82f?ixlib=rb-1.2.1&auto=format&fit=crop&w=600&q=80';
    };

    const formatPrice = (price) => `₹${parseFloat(price).toFixed(2)}`;

    // COMPONENTS

    const renderProductItem = ({ item }) => {
        const inStock = item.variations?.[0]?.stock_quantity > 0;

        return (
            <View style={styles.productCard}>
                {/* Image Section */}
                <View style={styles.productImageWrapper}>
                    <Image
                        source={{ uri: getProductImage(item) }}
                        style={styles.productImg}
                    />
                    {item.category && (
                        <View style={styles.categoryBadge}>
                            <Text style={styles.categoryBadgeText}>{item.category}</Text>
                        </View>
                    )}
                    <View style={[
                        styles.stockBadge,
                        inStock ? styles.stockBadgeIn : styles.stockBadgeOut
                    ]}>
                        <Text style={styles.stockBadgeText}>
                            {inStock ? 'In Stock' : 'Out of Stock'}
                        </Text>
                    </View>
                </View>

                {/* Content */}
                <View style={styles.productContent}>
                    <View style={styles.productHeader}>
                        <Text style={styles.productName} numberOfLines={1}>{item.name}</Text>
                        <Text style={styles.productDescription} numberOfLines={2}>{item.description}</Text>

                        <View style={styles.ratingRow}>
                            <View style={styles.ratingBadge}>
                                <Text style={styles.ratingText}>★ {item.rating || 4.5}</Text>
                            </View>
                            {/* MRP Logic: price * 1.15 */}
                            {item.variations?.[0] && (
                                <Text style={styles.mrpText}>
                                    M.R.P <Text style={styles.mrpValue}>
                                        {formatPrice((item.variations[0].price || item.price || 0) * 1.15)}
                                    </Text>
                                </Text>
                            )}
                        </View>
                    </View>

                    {/* Variations */}
                    <View style={styles.weightOptions}>
                        {item.variations?.map(variation => (
                            <View key={variation.id} style={styles.weightOption}>
                                <View style={styles.optionInfo}>
                                    <Text style={styles.weightText}>{variation.weight}</Text>
                                    <Text style={styles.priceText}>{formatPrice(variation.price)}</Text>
                                </View>
                                {variation.stock_quantity > 0 ? (
                                    <TouchableOpacity
                                        onPress={() => handleAddToCart(variation.id, item.name)}
                                        style={styles.addToCartBtn}
                                        activeOpacity={0.8}
                                    >
                                        <Text style={styles.addToCartText}>+ Add</Text>
                                    </TouchableOpacity>
                                ) : (
                                    <Text style={styles.outOfStockText}>Out of Stock</Text>
                                )}
                            </View>
                        ))}
                    </View>
                </View>
            </View>
        );
    };

    return (
        <View style={styles.container}>
            {/* ── Premium Branded Header ── */}
            <View style={styles.pageHeader}>
                <View style={styles.headerLeft}>
                    <Image
                        source={require('../../../logo.jpeg')}
                        style={styles.headerLogo}
                        resizeMode="contain"
                    />
                    <View>
                        <Text style={styles.pageTitle}>NBC Premium Beef</Text>
                        <Text style={styles.pageSubtitle}>Fresh · Halal · Delivered daily</Text>
                    </View>
                </View>
                <View style={styles.headerRight}>
                    <TouchableOpacity
                        style={styles.cartBtn}
                        onPress={() => router.push('/(customer)/cart')}
                    >
                        <Text style={styles.cartIcon}>🛒</Text>
                    </TouchableOpacity>
                </View>
            </View>

            {/* Error State */}
            {productsError ? (
                <View style={styles.alertError}>
                    <Text style={styles.alertErrorText}>Unable to load products: {productsError}</Text>
                    <TouchableOpacity onPress={fetchProducts}>
                        <Text style={styles.retryBtn}>Retry</Text>
                    </TouchableOpacity>
                </View>
            ) : null}

            {/* Filters Section */}
            <View style={styles.filtersSection}>
                <View style={styles.searchContainer}>
                    <View style={styles.searchInputWrapper}>
                        <Text style={styles.searchIcon}>🔍</Text>
                        <TextInput
                            style={styles.searchInput}
                            placeholder="Search beef cuts (e.g., steak, mince, ribs)..."
                            value={searchTerm}
                            onChangeText={setSearchTerm}
                            placeholderTextColor="#9ca3af" // var(--gray)
                        />
                        {searchTerm ? (
                            <TouchableOpacity onPress={() => setSearchTerm('')} style={styles.clearSearchBtn}>
                                <Text style={styles.clearSearchText}>✕</Text>
                            </TouchableOpacity>
                        ) : null}
                    </View>
                </View>

                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryScroll}>
                    {categories.map(category => (
                        <TouchableOpacity
                            key={category}
                            style={[
                                styles.categoryChip,
                                selectedCategory === (category === 'All Products' ? '' : category) && styles.categoryChipActive
                            ]}
                            onPress={() => setSelectedCategory(category === 'All Products' ? '' : category)}
                        >
                            <Text style={[
                                styles.categoryChipText,
                                selectedCategory === (category === 'All Products' ? '' : category) && styles.categoryChipTextActive
                            ]}>
                                {category}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </ScrollView>
            </View>

            {/* Loading / Grid / Empty */}
            {loading ? (
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color="#dc2626" />
                </View>
            ) : (
                <FlatList
                    data={products}
                    keyExtractor={item => item.id.toString()}
                    renderItem={renderProductItem}
                    numColumns={2} // Grid
                    columnWrapperStyle={styles.columnWrapper}
                    contentContainerStyle={styles.productsGrid}
                    ListEmptyComponent={
                        <View style={styles.emptyState}>
                            <Text style={styles.emptyIcon}>🥩</Text>
                            <Text style={styles.emptyTitle}>No products found</Text>
                            <Text style={styles.emptyDesc}>Try adjusting your search or filters</Text>
                            <TouchableOpacity
                                onPress={() => { setSearchTerm(''); setSelectedCategory(''); }}
                                style={styles.btnSecondary}
                            >
                                <Text style={styles.btnSecondaryText}>Clear All Filters</Text>
                            </TouchableOpacity>
                        </View>
                    }
                />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f8fafc', // var(--light)
    },
    // HEADER
    pageHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 14,
        paddingHorizontal: 16,
        backgroundColor: '#7c0a02',
        borderBottomLeftRadius: 20,
        borderBottomRightRadius: 20,
        shadowColor: '#7c0a02',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.4,
        shadowRadius: 12,
        elevation: 10,
    },
    headerLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    headerLogo: {
        width: 44,
        height: 44,
        borderRadius: 22,
        borderWidth: 2,
        borderColor: '#fbbf24',
        backgroundColor: '#fff',
    },
    headerRight: {},
    cartBtn: {
        backgroundColor: 'rgba(255,255,255,0.15)',
        width: 40, height: 40,
        borderRadius: 20,
        alignItems: 'center', justifyContent: 'center',
        borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
    },
    cartIcon: { fontSize: 18 },
    pageTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: '#ffffff',
    },
    pageSubtitle: {
        fontSize: 11,
        color: 'rgba(255,255,255,0.6)',
        marginTop: 1,
    },
    // FILTERS
    filtersSection: {
        backgroundColor: 'white',
        borderRadius: 12,
        padding: 16,
        marginHorizontal: 16,
        marginBottom: 16,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
        elevation: 2,
    },
    searchContainer: {
        marginBottom: 16,
    },
    searchInputWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 2,
        borderColor: '#e2e8f0', // var(--gray-light)
        borderRadius: 12,
        paddingHorizontal: 12,
        height: 50,
        backgroundColor: '#fff',
    },
    searchIcon: {
        fontSize: 18,
        marginRight: 8,
    },
    searchInput: {
        flex: 1,
        fontSize: 16,
        color: '#0f172a',
    },
    clearSearchBtn: {
        padding: 4,
    },
    clearSearchText: {
        fontSize: 16,
        color: '#64748b',
    },
    categoryScroll: {
        gap: 8,
        paddingVertical: 4,
    },
    categoryChip: {
        paddingVertical: 8,
        paddingHorizontal: 16,
        backgroundColor: '#f8fafc', // var(--light)
        borderWidth: 2,
        borderColor: '#e2e8f0',
        borderRadius: 20,
    },
    categoryChipActive: {
        backgroundColor: '#dc2626', // var(--primary)
        borderColor: '#dc2626',
    },
    categoryChipText: {
        fontWeight: '500',
        color: '#475569', // var(--gray-dark)
    },
    categoryChipTextActive: {
        color: 'white',
    },
    // ALERT
    alertError: {
        backgroundColor: '#fee2e2',
        borderColor: '#fecaca',
        borderWidth: 1,
        padding: 12,
        marginHorizontal: 16,
        marginBottom: 16,
        borderRadius: 8,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    alertErrorText: {
        color: '#dc2626',
        flex: 1,
        marginRight: 8,
    },
    retryBtn: {
        color: '#dc2626',
        fontWeight: 'bold',
        textDecorationLine: 'underline',
    },
    // GRID
    productsGrid: {
        paddingHorizontal: 16,
        paddingBottom: 24,
    },
    columnWrapper: {
        justifyContent: 'space-between',
        marginBottom: 16,
    },
    // CARD
    productCard: {
        backgroundColor: 'white',
        borderRadius: 12,
        overflow: 'hidden',
        width: (width - 48) / 2, // 2 columns with padding (16*2 sides + 16 gap) -> approx
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 6,
        elevation: 3,
    },
    productImageWrapper: {
        height: (width - 48) / 2, // Aspect Ration 1:1
        backgroundColor: '#f8fafc',
        position: 'relative',
    },
    productImg: {
        width: '100%',
        height: '100%',
        resizeMode: 'cover',
    },
    categoryBadge: {
        position: 'absolute',
        top: 8,
        right: 8,
        backgroundColor: 'rgba(255,255,255,0.9)',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 12,
    },
    categoryBadgeText: {
        fontSize: 10,
        fontWeight: '600',
        color: '#0f172a',
    },
    stockBadge: {
        position: 'absolute',
        top: 8,
        left: 8,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 12,
    },
    stockBadgeIn: {
        backgroundColor: '#059669', // var(--success)
    },
    stockBadgeOut: {
        backgroundColor: '#dc2626', // var(--danger)
    },
    stockBadgeText: {
        color: 'white',
        fontSize: 10,
        fontWeight: '700',
    },
    productContent: {
        padding: 12,
    },
    productHeader: {
        marginBottom: 12,
    },
    productName: {
        fontSize: 16,
        fontWeight: '700',
        color: '#0f172a',
        marginBottom: 4,
    },
    productDescription: {
        fontSize: 12,
        color: '#64748b',
        marginBottom: 8,
        height: 32, // approx 2 lines
    },
    ratingRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    ratingBadge: {
        backgroundColor: '#fef3c7',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 12,
    },
    ratingText: {
        color: '#92400e',
        fontWeight: '700',
        fontSize: 12,
    },
    mrpText: {
        fontSize: 12,
        color: '#64748b',
    },
    mrpValue: {
        textDecorationLine: 'line-through',
        color: '#475569',
    },
    weightOptions: {
        gap: 8,
    },
    weightOption: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: '#f8fafc',
        padding: 8,
        borderRadius: 8,
    },
    optionInfo: {
        flex: 1,
    },
    weightText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#0f172a',
    },
    priceText: {
        fontSize: 14,
        fontWeight: '700',
        color: '#dc2626',
    },
    addToCartBtn: {
        backgroundColor: '#dc2626',
        paddingVertical: 6,
        paddingHorizontal: 12,
        borderRadius: 8,
    },
    addToCartText: {
        color: 'white',
        fontWeight: '600',
        fontSize: 12,
    },
    outOfStockText: {
        color: '#dc2626',
        fontWeight: '600',
        fontSize: 12,
    },
    // LOADING / EMPTY
    loadingContainer: {
        height: 200,
        justifyContent: 'center',
        alignItems: 'center',
    },
    emptyState: {
        alignItems: 'center',
        paddingVertical: 40,
    },
    emptyIcon: {
        fontSize: 48,
        marginBottom: 16,
        opacity: 0.5,
    },
    emptyTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: '#0f172a',
        marginBottom: 4,
    },
    emptyDesc: {
        color: '#64748b',
        marginBottom: 24,
    },
    btnSecondary: {
        borderWidth: 1,
        borderColor: '#e2e8f0',
        paddingVertical: 8,
        paddingHorizontal: 16,
        borderRadius: 8,
    },
    btnSecondaryText: {
        color: '#0f172a',
        fontWeight: '600',
    },
});

