import React, { useState, useEffect, useCallback } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    TextInput, ActivityIndicator, Alert, Modal, Image, Dimensions
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../../src/context/AuthContext';
import { useCart } from '../../../src/context/CartContext';
import { supabase } from '../../../src/lib/supabase';

const { width } = Dimensions.get('window');

// Pincode Helper
const fetchCityState = async (pincode) => {
    try {
        const response = await fetch(`https://api.postalpincode.in/pincode/${pincode}`);
        const data = await response.json();
        if (data && data[0] && data[0].PostOffice && data[0].PostOffice.length > 0) {
            const { District, State } = data[0].PostOffice[0];
            return { city: District, state: State };
        }
    } catch (error) {
        console.error('Pincode fetch error:', error);
    }
    return null;
};

export default function CartPage() {
    const { user } = useAuth();
    const [loading, setLoading] = useState(true);

    const {
        cartItems,
        loading: cartLoading,
        updateQuantity,
        removeFromCart,
        clearCart,
        refreshCart
    } = useCart();

    const [processing, setProcessing] = useState(false);
    const [discount, setDiscount] = useState(0); // Restoring missing state

    // Address Management State
    const [addresses, setAddresses] = useState([]);
    const [selectedAddress, setSelectedAddress] = useState(null);
    const [showAddressModal, setShowAddressModal] = useState(false);
    const [addressForm, setAddressForm] = useState({
        full_address: '',
        landmark: '',
        pincode: '',
        city: '',
        state: '',
        is_default: false
    });
    const [fetchingPincode, setFetchingPincode] = useState(false);

    // Coupon State
    const [couponCode, setCouponCode] = useState('');
    const [showCoupon, setShowCoupon] = useState(false);
    const [applyingCoupon, setApplyingCoupon] = useState(false);

    // Payment State
    const [paymentMethod, setPaymentMethod] = useState('cod');

    // Sync local loading with context
    useEffect(() => {
        setLoading(cartLoading);
    }, [cartLoading]);

    // Fetch addresses from database
    const fetchAddresses = async () => {
        if (!user?.id) return;
        try {
            const { data, error } = await supabase
                .from('addresses')
                .select('*')
                .eq('user_id', user.id)
                .order('is_default', { ascending: false });

            if (error) throw error;
            setAddresses(data || []);

            // Auto-select default address
            const defaultAddr = data?.find(a => a.is_default);
            if (defaultAddr) setSelectedAddress(defaultAddr.id);
        } catch (err) {
            console.error('Fetch addresses error:', err);
        }
    };

    // Refresh on focus
    useEffect(() => {
        refreshCart();
        fetchAddresses();
    }, [user]);

    // Actions Wrapper (Context handles Logic)
    const handleRemove = (id) => {
        Alert.alert('Remove Item', 'Are you sure?', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Remove', style: 'destructive', onPress: () => removeFromCart(id) }
        ]);
    };

    const handleClear = () => {
        Alert.alert('Clear Cart', 'Remove all items?', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Clear All', style: 'destructive', onPress: clearCart }
        ]);
    };

    // Address Actions
    const handlePincodeChange = async (text) => {
        setAddressForm(prev => ({ ...prev, pincode: text }));
        if (text.length === 6) {
            setFetchingPincode(true);
            const result = await fetchCityState(text);
            setFetchingPincode(false);
            if (result) {
                setAddressForm(prev => ({ ...prev, city: result.city, state: result.state }));
            }
        }
    };

    const saveAddress = async () => {
        if (!addressForm.full_address || !addressForm.pincode) {
            Alert.alert('Error', 'Full address and pincode are required');
            return;
        }

        try {
            if (addressForm.is_default) {
                await supabase.from('addresses').update({ is_default: false }).eq('user_id', user.id);
            }

            const { error } = await supabase.from('addresses').insert({
                user_id: user.id,
                full_address: addressForm.full_address,
                landmark: addressForm.landmark,
                pincode: addressForm.pincode,
                city: addressForm.city,
                state: addressForm.state,
                is_default: addressForm.is_default
            });

            if (error) throw error;

            setShowAddressModal(false);
            setAddressForm({ full_address: '', landmark: '', pincode: '', city: '', state: '', is_default: false });
            fetchAddresses();
        } catch (err) {
            console.error('Save address error:', err);
            Alert.alert('Error', 'Failed to save address');
        }
    };

    // Coupon
    const applyCoupon = async () => {
        if (!couponCode) {
            Alert.alert('Error', 'Please enter a coupon code');
            return;
        }
        setApplyingCoupon(true);
        try {
            // Simulate Coupon Check (Table check)
            const { data, error } = await supabase
                .from('coupons')
                .select('*')
                .eq('code', couponCode.toUpperCase())
                .eq('is_active', true)
                .single();

            if (error || !data) {
                Alert.alert('Invalid Coupon', 'Code not found or expired');
                setDiscount(0);
            } else {
                // Simplified Logic: Flat discount or percentage
                const discAmt = data.discount_amount || (subtotal * (data.discount_percentage / 100));
                setDiscount(discAmt);
                Alert.alert('Success', `Coupon Applied! Saved ₹${discAmt}`);
            }
        } catch (err) {
            Alert.alert('Error', 'Failed to apply coupon');
        } finally {
            setApplyingCoupon(false);
        }
    };

    // Checkout Logic
    const placeOrder = async () => {
        if (!selectedAddress) {
            Alert.alert('Error', 'Please select a delivery address');
            return;
        }

        if (paymentMethod === 'upi') {
            Alert.alert('Online Payment', 'Online payments will be available in the next update. Please use Cash on Delivery.', [
                { text: 'OK', onPress: () => setPaymentMethod('cod') }
            ]);
            return;
        }

        setProcessing(true);
        try {
            // 1. Create Order
            const { data: orderData, error: orderError } = await supabase
                .from('orders')
                .insert({
                    order_number: `ORD-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                    user_id: user.id,
                    address_id: selectedAddress,
                    subtotal: subtotal,
                    final_amount: total,
                    discount: discount,
                    order_status: 'placed',
                    payment_method: 'cod',
                    payment_status: 'pending'
                })
                .select('id')
                .single();

            if (orderError) throw orderError;

            // 2. Insert Order Items
            const orderItems = cartItems.map(item => ({
                order_id: orderData.id,
                variation_id: item.variation_id,
                quantity: item.quantity,
                price: item.price,
                product_name: item.name, // Snapshot Name
                weight: item.weight     // Snapshot Weight
            }));

            const { error: itemsError } = await supabase
                .from('order_items')
                .insert(orderItems);

            if (itemsError) throw itemsError;

            // 3. Clear Cart
            await clearCart();

            Alert.alert('Success', 'Order placed successfully! 🍖', [
                { text: 'View Orders', onPress: () => router.replace('/orders') } // Will implement orders page next
            ]);

        } catch (err) {
            console.error('Place order error:', err);
            Alert.alert('Error', `Failed to place order: ${err.message || 'Unknown error'}`);
        } finally {
            setProcessing(false);
        }
    };

    const subtotal = cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const total = Math.max(0, subtotal - discount);

    if (loading) {
        return <View style={styles.center}><ActivityIndicator size="large" color="#dc2626" /></View>;
    }

    if (cartItems.length === 0) {
        return (
            <View style={styles.emptyContainer}>
                <Text style={styles.emptyIcon}>🛒</Text>
                <Text style={styles.emptyTitle}>Your cart is empty</Text>
                <Text style={styles.emptySubtitle}>Add some delicious beef cuts to get started</Text>
                <TouchableOpacity style={styles.browseBtn} onPress={() => router.push('/(customer)/home')}>
                    <Text style={styles.browseBtnText}>Browse Products</Text>
                </TouchableOpacity>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.headerTitle}>Shopping Cart</Text>
                <Text style={styles.headerSubtitle}>{cartItems.length} items</Text>
            </View>

            <ScrollView style={styles.content}>
                {/* Cart Items */}
                <View style={styles.itemsHeader}>
                    <Text style={styles.sectionTitle}>Items</Text>
                    <TouchableOpacity onPress={handleClear}>
                        <Text style={styles.clearText}>Clear All</Text>
                    </TouchableOpacity>
                </View>

                {cartItems.map(item => (
                    <View key={item.id} style={styles.cartItem}>
                        <Image source={{ uri: item.image_url }} style={styles.itemImage} resizeMode="cover" />
                        <View style={styles.itemInfo}>
                            <Text style={styles.itemName}>{item.name}</Text>
                            <Text style={styles.itemWeight}>{item.weight}</Text>
                            <Text style={styles.itemPrice}>₹{item.price}</Text>
                        </View>
                        <View style={styles.itemActions}>
                            <View style={styles.qtyControl}>
                                <TouchableOpacity onPress={() => updateQuantity(item.id, item.quantity - 1)} style={styles.qtyBtn}>
                                    <Text style={styles.qtyBtnText}>-</Text>
                                </TouchableOpacity>
                                <Text style={styles.qtyText}>{item.quantity}</Text>
                                <TouchableOpacity onPress={() => updateQuantity(item.id, item.quantity + 1)} style={styles.qtyBtn}>
                                    <Text style={styles.qtyBtnText}>+</Text>
                                </TouchableOpacity>
                            </View>
                            <Text style={styles.itemTotal}>Total: ₹{item.price * item.quantity}</Text>
                        </View>
                        <TouchableOpacity onPress={() => handleRemove(item.id)} style={styles.removeBtn}>
                            <Ionicons name="close" size={20} color="#94a3b8" />
                        </TouchableOpacity>
                    </View>
                ))}

                {/* Checkout Section */}
                <View style={styles.checkoutCard}>
                    <Text style={styles.checkoutTitle}>Order Summary</Text>

                    <View style={styles.summaryRow}>
                        <Text style={styles.summaryLabel}>Subtotal</Text>
                        <Text style={styles.summaryValue}>₹{subtotal}</Text>
                    </View>
                    {discount > 0 && (
                        <View style={styles.summaryRow}>
                            <Text style={[styles.summaryLabel, styles.discountText]}>Discount</Text>
                            <Text style={[styles.summaryValue, styles.discountText]}>-₹{discount}</Text>
                        </View>
                    )}
                    <View style={[styles.summaryRow, styles.totalRow]}>
                        <Text style={styles.totalLabel}>Total Amount</Text>
                        <Text style={styles.totalValue}>₹{total}</Text>
                    </View>

                    {/* Coupons */}
                    <TouchableOpacity style={styles.couponHeader} onPress={() => setShowCoupon(!showCoupon)}>
                        <Text style={styles.couponHeaderText}>🎁 Have a coupon code?</Text>
                        <Ionicons name={showCoupon ? 'remove' : 'add'} size={20} color="#dc2626" />
                    </TouchableOpacity>

                    {showCoupon && (
                        <View style={styles.couponInputContainer}>
                            <TextInput
                                style={styles.couponInput}
                                placeholder="Enter code"
                                value={couponCode}
                                onChangeText={setCouponCode}
                                autoCapitalize="characters"
                            />
                            <TouchableOpacity style={styles.applyBtn} onPress={applyCoupon} disabled={applyingCoupon}>
                                {applyingCoupon ? <ActivityIndicator color="white" size="small" /> : <Text style={styles.applyBtnText}>Apply</Text>}
                            </TouchableOpacity>
                        </View>
                    )}

                    {/* Address Selection */}
                    <Text style={styles.sectionHeader}>Delivery Address</Text>
                    {addresses.length === 0 ? (
                        <Text style={styles.noAddressText}>No addresses saved.</Text>
                    ) : (
                        addresses.map(addr => (
                            <TouchableOpacity
                                key={addr.id}
                                style={[styles.addressOption, selectedAddress === addr.id && styles.selectedAddress]}
                                onPress={() => setSelectedAddress(addr.id)}
                            >
                                <View style={styles.radioOuter}>
                                    {selectedAddress === addr.id && <View style={styles.radioInner} />}
                                </View>
                                <View style={styles.addressContent}>
                                    <View style={styles.row}>
                                        <Text style={styles.addressType}>{addr.is_default ? 'Default' : 'Address'}</Text>
                                    </View>
                                    <Text style={styles.addressDetail}>{addr.full_address}</Text>
                                    <Text style={styles.addressSub}>{addr.city}, {addr.pincode}</Text>
                                </View>
                            </TouchableOpacity>
                        ))
                    )}

                    <TouchableOpacity style={styles.addAddrBtn} onPress={() => setShowAddressModal(true)}>
                        <Text style={styles.addAddrText}>+ Add New Address</Text>
                    </TouchableOpacity>

                    {/* Payment Method */}
                    <Text style={styles.sectionHeader}>Payment Method</Text>
                    <TouchableOpacity style={styles.paymentOption} onPress={() => setPaymentMethod('cod')}>
                        <View style={styles.radioOuter}>
                            {paymentMethod === 'cod' && <View style={styles.radioInner} />}
                        </View>
                        <Text style={styles.paymentIcon}>💰</Text>
                        <View>
                            <Text style={styles.paymentTitle}>Cash on Delivery</Text>
                            <Text style={styles.paymentDesc}>Pay when you receive</Text>
                        </View>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.paymentOption} onPress={() => setPaymentMethod('upi')}>
                        <View style={styles.radioOuter}>
                            {paymentMethod === 'upi' && <View style={styles.radioInner} />}
                        </View>
                        <Text style={styles.paymentIcon}>💳</Text>
                        <View>
                            <Text style={styles.paymentTitle}>Online Payment</Text>
                            <Text style={styles.paymentDesc}>Razorpay (UPI, Cards)</Text>
                        </View>
                    </TouchableOpacity>

                    {/* Place Order Button */}
                    <TouchableOpacity
                        style={[styles.checkoutBtn, processing && styles.disabledBtn]}
                        onPress={placeOrder}
                        disabled={processing}
                    >
                        {processing ? (
                            <ActivityIndicator color="white" />
                        ) : (
                            <Text style={styles.checkoutBtnText}>Place Order · ₹{total}</Text>
                        )}
                    </TouchableOpacity>

                    <View style={styles.secureRow}>
                        <Text style={styles.secureText}>🔒 Secure checkout</Text>
                    </View>
                </View>
                <View style={{ height: 40 }} />
            </ScrollView>

            {/* Address Modal */}
            <Modal visible={showAddressModal} animationType="slide" transparent>
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Add New Address</Text>
                            <TouchableOpacity onPress={() => setShowAddressModal(false)}>
                                <Ionicons name="close" size={24} color="#0f172a" />
                            </TouchableOpacity>
                        </View>

                        <ScrollView contentContainerStyle={styles.modalForm}>
                            <Text style={styles.label}>Full Address *</Text>
                            <TextInput
                                style={[styles.input, { height: 80 }]}
                                multiline
                                value={addressForm.full_address}
                                onChangeText={t => setAddressForm({ ...addressForm, full_address: t })}
                                placeholder="House no, Street, Area"
                            />

                            <View style={styles.rowInputs}>
                                <View style={{ flex: 1, marginRight: 8 }}>
                                    <Text style={styles.label}>Pincode *</Text>
                                    <TextInput
                                        style={styles.input}
                                        value={addressForm.pincode}
                                        onChangeText={handlePincodeChange}
                                        keyboardType="numeric"
                                        maxLength={6}
                                        placeholder="635xxx"
                                    />
                                    {fetchingPincode && <Text style={styles.helperText}>Fetching details...</Text>}
                                </View>
                                <View style={{ flex: 1, marginLeft: 8 }}>
                                    <Text style={styles.label}>City</Text>
                                    <TextInput
                                        style={[styles.input, styles.readOnly]}
                                        value={addressForm.city}
                                        editable={false}
                                    />
                                </View>
                            </View>

                            <Text style={styles.label}>State</Text>
                            <TextInput
                                style={[styles.input, styles.readOnly]}
                                value={addressForm.state}
                                editable={false}
                            />

                            <Text style={styles.label}>Landmark</Text>
                            <TextInput
                                style={styles.input}
                                value={addressForm.landmark}
                                onChangeText={t => setAddressForm({ ...addressForm, landmark: t })}
                                placeholder="Nearby landmark"
                            />

                            <TouchableOpacity
                                style={styles.checkboxRow}
                                onPress={() => setAddressForm(prev => ({ ...prev, is_default: !prev.is_default }))}
                            >
                                <View style={[styles.checkbox, addressForm.is_default && styles.checked]}>
                                    {addressForm.is_default && <Text style={styles.checkMark}>✓</Text>}
                                </View>
                                <Text style={styles.checkboxLabel}>Set as default address</Text>
                            </TouchableOpacity>

                            <TouchableOpacity style={styles.saveBtn} onPress={saveAddress}>
                                <Text style={styles.saveBtnText}>Save Address</Text>
                            </TouchableOpacity>
                        </ScrollView>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f8fafc' },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    header: { padding: 20, backgroundColor: 'white', borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
    headerTitle: { fontSize: 24, fontWeight: 'bold', color: '#0f172a' },
    headerSubtitle: { color: '#64748b' },

    emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
    emptyIcon: { fontSize: 64, marginBottom: 20 },
    emptyTitle: { fontSize: 24, fontWeight: 'bold', color: '#0f172a', marginBottom: 8 },
    emptySubtitle: { color: '#64748b', marginBottom: 24, textAlign: 'center' },
    browseBtn: { backgroundColor: '#dc2626', paddingVertical: 12, paddingHorizontal: 24, borderRadius: 8 },
    browseBtnText: { color: 'white', fontWeight: 'bold' },

    content: { flex: 1 },
    itemsHeader: { flexDirection: 'row', justifyContent: 'space-between', padding: 16, alignItems: 'center' },
    sectionTitle: { fontSize: 18, fontWeight: 'bold', color: '#0f172a' },
    clearText: { color: '#dc2626', fontSize: 14 },

    cartItem: { flexDirection: 'row', backgroundColor: 'white', padding: 12, marginHorizontal: 16, marginBottom: 12, borderRadius: 12, alignItems: 'center' },
    itemImage: { width: 80, height: 80, borderRadius: 8, backgroundColor: '#f1f5f9' },
    itemInfo: { flex: 1, paddingHorizontal: 12 },
    itemName: { fontWeight: '600', color: '#0f172a', fontSize: 16 },
    itemWeight: { color: '#64748b', fontSize: 12 },
    itemPrice: { color: '#dc2626', fontWeight: 'bold', marginTop: 4 },
    itemActions: { alignItems: 'flex-end', gap: 8 },
    qtyControl: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f1f5f9', borderRadius: 8 },
    qtyBtn: { padding: 8 },
    qtyBtnText: { fontSize: 18, fontWeight: 'bold', color: '#0f172a' },
    qtyText: { paddingHorizontal: 8, fontWeight: 'bold' },
    itemTotal: { fontSize: 10, color: '#64748b' },
    removeBtn: { position: 'absolute', top: 8, right: 8 },

    checkoutCard: { backgroundColor: 'white', margin: 16, padding: 20, borderRadius: 16, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 10, elevation: 2 },
    checkoutTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 16, color: '#0f172a' },
    summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
    summaryLabel: { color: '#64748b' },
    summaryValue: { fontWeight: '600', color: '#0f172a' },
    discountText: { color: '#16a34a' },
    totalRow: { borderTopWidth: 1, borderTopColor: '#e2e8f0', paddingTop: 12, marginTop: 4 },
    totalLabel: { fontWeight: 'bold', fontSize: 16, color: '#0f172a' },
    totalValue: { fontWeight: 'bold', fontSize: 18, color: '#dc2626' },

    couponHeader: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, borderTopWidth: 1, borderBottomWidth: 1, borderColor: '#e2e8f0', marginVertical: 16 },
    couponHeaderText: { color: '#475569', fontWeight: '500' },
    couponInputContainer: { flexDirection: 'row', gap: 8, marginBottom: 16 },
    couponInput: { flex: 1, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, padding: 8, backgroundColor: '#f8fafc' },
    applyBtn: { backgroundColor: '#475569', borderRadius: 8, justifyContent: 'center', paddingHorizontal: 16 },
    applyBtnText: { color: 'white', fontWeight: '600' },

    sectionHeader: { fontSize: 14, fontWeight: '700', color: '#0f172a', marginBottom: 12, marginTop: 8 },
    addressOption: { flexDirection: 'row', padding: 12, borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, marginBottom: 8 },
    selectedAddress: { borderColor: '#dc2626', backgroundColor: '#fef2f2' },
    radioOuter: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: '#94a3b8', marginRight: 12, marginTop: 2, justifyContent: 'center', alignItems: 'center' },
    radioInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#dc2626' },
    addressContent: { flex: 1 },
    addressType: { fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 2 },
    addressDetail: { color: '#0f172a', fontSize: 14 },
    addressSub: { color: '#64748b', fontSize: 12 },
    noAddressText: { color: '#64748b', fontStyle: 'italic', marginBottom: 12 },
    addAddrBtn: { padding: 12, borderWidth: 1, borderColor: '#cbd5e1', borderStyle: 'dashed', borderRadius: 8, alignItems: 'center', marginBottom: 16 },
    addAddrText: { color: '#475569', fontWeight: '600' },

    paymentOption: { flexDirection: 'row', alignItems: 'center', padding: 12, borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, marginBottom: 8 },
    paymentIcon: { fontSize: 20, marginHorizontal: 12 },
    paymentTitle: { fontWeight: '600', color: '#0f172a' },
    paymentDesc: { fontSize: 12, color: '#64748b' },

    checkoutBtn: { backgroundColor: '#dc2626', padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 16 },
    disabledBtn: { opacity: 0.7 },
    checkoutBtnText: { color: 'white', fontWeight: 'bold', fontSize: 16 },
    secureRow: { alignItems: 'center', marginTop: 12 },
    secureText: { color: '#64748b', fontSize: 12 },

    // Modal
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
    modalContent: { backgroundColor: 'white', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, maxHeight: '80%' },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
    modalTitle: { fontSize: 20, fontWeight: 'bold', color: '#0f172a' },
    modalForm: { paddingBottom: 24 },
    label: { fontSize: 14, fontWeight: '500', color: '#475569', marginBottom: 6 },
    input: { borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, padding: 12, marginBottom: 16, backgroundColor: '#fff', color: '#0f172a' },
    readOnly: { backgroundColor: '#f1f5f9', color: '#94a3b8' },
    rowInputs: { flexDirection: 'row', justifyContent: 'space-between' },
    helperText: { fontSize: 10, color: '#64748b', marginTop: -12, marginBottom: 12 },
    checkboxRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
    checkbox: { width: 20, height: 20, borderWidth: 2, borderColor: '#cbd5e1', borderRadius: 4, marginRight: 8, justifyContent: 'center', alignItems: 'center' },
    checked: { backgroundColor: '#dc2626', borderColor: '#dc2626' },
    checkMark: { color: 'white', fontSize: 12, fontWeight: 'bold' },
    checkboxLabel: { color: '#475569' },
    saveBtn: { backgroundColor: '#dc2626', padding: 16, borderRadius: 12, alignItems: 'center' },
    saveBtnText: { color: 'white', fontWeight: 'bold' },
});

