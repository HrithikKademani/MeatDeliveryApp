import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    TextInput, ActivityIndicator, Alert, Modal, Image, Dimensions
} from 'react-native';
import { WebView } from 'react-native-webview';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';
import { useCart } from '../../src/context/CartContext';
import { supabase } from '../../src/lib/supabase';

const { width } = Dimensions.get('window');

const FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1607623814075-e51df1bdc82f?ixlib=rb-1.2.1&auto=format&fit=crop&w=600&q=80';

// ── Pincode Helper ─────────────────────────────────────────────────────────
const fetchCityState = async (pincode) => {
    try {
        const response = await fetch(`https://api.postalpincode.in/pincode/${pincode}`);
        const data = await response.json();
        if (data?.[0]?.PostOffice?.length > 0) {
            const { District, State } = data[0].PostOffice[0];
            return { city: District, state: State };
        }
    } catch (error) {
        console.error('Pincode fetch error:', error);
    }
    return null;
};

// ── Razorpay WebView HTML ──────────────────────────────────────────────────
// Injects into a WebView. Razorpay SDK loads over the network.
// On success/failure it posts a message back to RN via postMessage.
const getRazorpayHTML = ({ keyId, razorpayOrderId, amount, name, email, phone, businessName }) => `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body { margin: 0; display: flex; justify-content: center; align-items: center;
           min-height: 100vh; background: #f8fafc; font-family: sans-serif; }
    .loading { text-align: center; color: #475569; }
    .spinner { border: 3px solid #f1f5f9; border-top: 3px solid #dc2626;
               border-radius: 50%; width: 40px; height: 40px;
               animation: spin 1s linear infinite; margin: 0 auto 16px; }
    @keyframes spin { to { transform: rotate(360deg); } }
  </style>
</head>
<body>
  <div class="loading">
    <div class="spinner"></div>
    <p>Opening payment gateway…</p>
  </div>
  <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
  <script>
    function initRazorpay() {
      var options = {
        key: "${keyId}",
        amount: "${amount}",
        currency: "INR",
        name: "${businessName || 'NBC Premium Beef'}",
        description: "Order Payment",
        order_id: "${razorpayOrderId}",
        
        // ── Limit payment methods ──
        method: {
          upi: true,
          card: true,
          wallet: true,
          netbanking: false,
          emi: false,
          paylater: false
        },
        upi: {
          flow: "intent"
        },
        
        prefill: {
          name: "${name || ''}",
          email: "${email || ''}",
          contact: "${phone || ''}"
        },
        theme: { color: "#dc2626" },
        handler: function(response) {
          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'success',
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_order_id: response.razorpay_order_id,
            razorpay_signature: response.razorpay_signature
          }));
        },
        modal: {
          ondismiss: function() {
            window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'dismissed' }));
          },
          escape: false,
          animation: true
        }
      };
      var rzp = new Razorpay(options);
      rzp.on('payment.failed', function(response) {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'failed',
          code: response.error.code,
          description: response.error.description,
          reason: response.error.reason
        }));
      });
      rzp.open();
    }

    // Wait for Razorpay SDK to load
    if (document.readyState === 'complete') {
      setTimeout(initRazorpay, 300);
    } else {
      window.onload = function() { setTimeout(initRazorpay, 300); };
    }
  </script>
</body>
</html>
`;

export default function CartPage() {
    const { user } = useAuth();
    const router = useRouter();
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
    const [discount] = useState(0);

    // Address Management State
    const [addresses, setAddresses] = useState([]);
    const [selectedAddress, setSelectedAddress] = useState(null);
    const [showAddressModal, setShowAddressModal] = useState(false);
    const [addressForm, setAddressForm] = useState({
        full_address: '', landmark: '', pincode: '', city: '', state: '', is_default: false
    });
    const [fetchingPincode, setFetchingPincode] = useState(false);

    // Payment
    const [paymentMethod, setPaymentMethod] = useState('cod');

    // Razorpay WebView state
    const [razorpayVisible, setRazorpayVisible] = useState(false);
    const [razorpayHtml, setRazorpayHtml] = useState('');
    const [pendingOrderId, setPendingOrderId] = useState(null);

    useEffect(() => { setLoading(cartLoading); }, [cartLoading]);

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
            const defaultAddr = data?.find(a => a.is_default);
            if (defaultAddr) setSelectedAddress(defaultAddr.id);
        } catch (err) {
            console.error('Fetch addresses error:', err);
        }
    };

    useEffect(() => {
        refreshCart();
        fetchAddresses();
    }, [user]);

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

    const handlePincodeChange = async (text) => {
        setAddressForm(prev => ({ ...prev, pincode: text }));
        if (text.length === 6) {
            setFetchingPincode(true);
            const result = await fetchCityState(text);
            setFetchingPincode(false);
            if (result) setAddressForm(prev => ({ ...prev, city: result.city, state: result.state }));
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
            Alert.alert('Error', 'Failed to save address');
        }
    };

    const subtotal = cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const total = Math.max(0, subtotal - discount);

    // ── Create DB order (COD only — called immediately) ────────────────────
    const createCodOrder = async () => {
        const { data: orderData, error: orderError } = await supabase
            .from('orders')
            .insert({
                order_number: `ORD-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                user_id: user.id,
                address_id: selectedAddress,
                subtotal,
                final_amount: total,
                discount,
                order_status: 'placed',
                payment_method: 'cod',          // ✅ valid enum value
                payment_status: 'pending',
            })
            .select('id, order_number')
            .single();
        if (orderError) throw orderError;

        const orderItems = cartItems.map(item => ({
            order_id: orderData.id,
            variation_id: item.variation_id,
            quantity: item.quantity,
            price: item.price,
            product_name: item.name,
            weight: item.weight,
        }));
        const { error: itemsError } = await supabase.from('order_items').insert(orderItems);
        if (itemsError) throw itemsError;

        // --- TRIGGER FCM NOTIFICATION ---
        try {
            await supabase.functions.invoke('notify', {
                body: { action: 'new_order', order_id: orderData.id, order_number: orderData.order_number }
            });
        } catch (notifErr) {
            console.error('Failed to trigger notification:', notifErr.message);
        }

        return orderData.id;
    };

    // ── Create DB order BEFORE online payment ──────────────────────────────
    const initiateOnlineOrder = async () => {
        const paymentMethod = 'upi'; // ✅ valid enum value (maps to online/Razorpay)
        console.log('Saving payment method:', paymentMethod);

        const { data: orderData, error: orderError } = await supabase
            .from('orders')
            .insert({
                order_number: `ORD-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                user_id: user.id,
                address_id: selectedAddress,
                subtotal,
                final_amount: total,
                discount,
                order_status: 'pending_payment',         // ✅ changed from 'placed'
                payment_method: paymentMethod,  // ✅ valid enum
                payment_status: 'pending',      // ✅ payment not done yet
            })
            .select('id')
            .single();
        if (orderError) throw orderError;

        const orderItems = cartItems.map(item => ({
            order_id: orderData.id,
            variation_id: item.variation_id,
            quantity: item.quantity,
            price: item.price,
            product_name: item.name,
            weight: item.weight,
        }));
        const { error: itemsError } = await supabase.from('order_items').insert(orderItems);
        if (itemsError) throw itemsError;

        return orderData.id;
    };

    // ── COD Flow ─────────────────────────────────────────────────────
    const placeCodOrder = async () => {
        setProcessing(true);
        try {
            await createCodOrder();
            await clearCart();
            Alert.alert('✅ Order Placed!', 'Your order has been placed successfully. Pay on delivery.', [
                { text: 'View Orders', onPress: () => router.replace('/orders') }
            ]);
        } catch (err) {
            Alert.alert('Error', `Failed to place order: ${err.message}`);
        } finally {
            setProcessing(false);
        }
    };

    // ── Online Payment Flow ───────────────────────────────────────────
    const placeOnlineOrder = async () => {
        setProcessing(true);
        try {
            // Step 1: Create DB order first (pending state)
            const orderId = await initiateOnlineOrder();
            setPendingOrderId(orderId);

            // Step 2: Create Razorpay order server-side
            const { data: fnData, error: fnError } = await supabase.functions.invoke('payment-create', {
                body: { amount: total, currency: 'INR', receipt: orderId }
            });

            console.log('[payment-create] response:', JSON.stringify(fnData));
            if (fnError) {
                console.error('[payment-create] fnError:', fnError.message);
                throw new Error('Could not reach payment server: ' + fnError.message);
            }
            if (!fnData?.success) {
                console.error('[payment-create] business error:', fnData?.error);
                throw new Error(fnData?.error ?? 'Payment setup failed. Please try again.');
            }

            const { razorpay_order_id, amount: rzpAmount, key_id } = fnData;

            // Step 3: Open Razorpay WebView
            const html = getRazorpayHTML({
                keyId: key_id,
                razorpayOrderId: razorpay_order_id,
                amount: rzpAmount,
                name: user?.user_metadata?.name || '',
                email: user?.email || '',
                phone: user?.user_metadata?.phone || '',
                businessName: 'NBC Premium Beef',
            });
            setRazorpayHtml(html);
            setRazorpayVisible(true);
        } catch (err) {
            console.error('Payment init error:', err);
            Alert.alert('Payment Failed', err.message || 'Could not initiate payment. Please try again.');
        } finally {
            setProcessing(false);
        }
    };

    // ── Handles WebView messages from Razorpay ─────────────────────────
    const handleRazorpayMessage = async (event) => {
        let msg;
        try { msg = JSON.parse(event.nativeEvent.data); } catch { return; }

        setRazorpayVisible(false);

        if (msg.type === 'success') {
            try {
                // Step 1: Verify signature and update DB server-side
                const { data: verifyData, error: verifyErr } = await supabase.functions.invoke('payment-verify', {
                    body: {
                        razorpay_order_id: msg.razorpay_order_id,
                        razorpay_payment_id: msg.razorpay_payment_id,
                        razorpay_signature: msg.razorpay_signature,
                        db_order_id: pendingOrderId, // Pass the pending order ID to be completed
                    }
                });

                console.log('[payment-verify] response:', JSON.stringify(verifyData));
                if (verifyErr) console.error('[payment-verify] fnError:', verifyErr.message);

                if (verifyErr || !verifyData?.success) {
                    Alert.alert('⚠️ Verification Failed',
                        verifyData?.error || 'Payment could not be verified. Please contact support with Payment ID: ' + msg.razorpay_payment_id);
                    return;
                }

                // Step 2: Signature verified ✅ and DB updated
                // Ensure order_status is placed now that payment succeeded!
                const { data: updatedOrder } = await supabase.from('orders')
                    .update({ order_status: 'placed', payment_status: 'paid' })
                    .eq('id', pendingOrderId)
                    .select('id, order_number')
                    .single();

                // --- TRIGGER FCM NOTIFICATION ---
                try {
                    if (updatedOrder) {
                        await supabase.functions.invoke('notify', {
                            body: { action: 'new_order', order_id: updatedOrder.id, order_number: updatedOrder.order_number }
                        });
                    }
                } catch (notifErr) {
                    console.error('Failed to trigger online order notification:', notifErr.message);
                }

                // Clear cart & show success
                await clearCart();
                setPendingOrderId(null);
                Alert.alert('✅ Payment Successful!',
                    `Payment ID: ${msg.razorpay_payment_id}\nYour order is confirmed!`, [
                    { text: 'View Orders', onPress: () => router.replace('/orders') }
                ]);
            } catch (err) {
                console.error('Post-payment error:', err.message);
                Alert.alert('Error', 'Payment was verified but an error occurred: ' + err.message +
                    '\n\nPlease contact support with Payment ID: ' + msg.razorpay_payment_id);
            }

        } else if (msg.type === 'dismissed') {
            if (pendingOrderId) {
                await supabase.from('orders').update({ order_status: 'cancelled', payment_status: 'failed' }).eq('id', pendingOrderId);
                setPendingOrderId(null);
            }
            Alert.alert('Payment Cancelled', 'Payment window closed. Order was not placed.');

        } else if (msg.type === 'failed') {
            if (pendingOrderId) {
                await supabase.from('orders').update({ order_status: 'cancelled', payment_status: 'failed' }).eq('id', pendingOrderId);
                setPendingOrderId(null);
            }
            Alert.alert('❌ Payment Failed', msg.description || 'Payment was declined. Please try again or use COD.');
        }
    };

    const placeOrder = () => {
        if (!selectedAddress) {
            Alert.alert('Select Address', 'Please select a delivery address first.');
            return;
        }
        if (paymentMethod === 'cod') {
            placeCodOrder();
        } else {
            placeOnlineOrder();
        }
    };

    // ── Render ─────────────────────────────────────────────────────────────
    if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#dc2626" /></View>;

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
                        <Image
                            source={{ uri: item.image_url?.trim() ? item.image_url : FALLBACK_IMAGE }}
                            style={styles.itemImage} resizeMode="cover"
                        />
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

                    {/* Delivery Address */}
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
                                    <Text style={styles.addressType}>{addr.is_default ? 'Default' : 'Address'}</Text>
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

                    {/* COD */}
                    <TouchableOpacity
                        style={[styles.paymentOption, paymentMethod === 'cod' && styles.paymentOptionSelected]}
                        onPress={() => setPaymentMethod('cod')}
                    >
                        <View style={styles.radioOuter}>
                            {paymentMethod === 'cod' && <View style={styles.radioInner} />}
                        </View>
                        <Text style={styles.paymentIcon}>💰</Text>
                        <View>
                            <Text style={styles.paymentTitle}>Cash on Delivery</Text>
                            <Text style={styles.paymentDesc}>Pay when you receive</Text>
                        </View>
                    </TouchableOpacity>

                    {/* Online / Razorpay */}
                    <TouchableOpacity
                        style={[styles.paymentOption, paymentMethod === 'online' && styles.paymentOptionSelected]}
                        onPress={() => setPaymentMethod('online')}
                    >
                        <View style={styles.radioOuter}>
                            {paymentMethod === 'online' && <View style={styles.radioInner} />}
                        </View>
                        <Text style={styles.paymentIcon}>💳</Text>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.paymentTitle}>Online Payment</Text>
                            <Text style={styles.paymentDesc}>UPI · Cards · Net Banking · Wallets</Text>
                        </View>
                        <View style={styles.rzpBadge}>
                            <Text style={styles.rzpBadgeText}>Secured by</Text>
                            <Text style={styles.rzpBadgeBrand}>Razorpay</Text>
                        </View>
                    </TouchableOpacity>

                    {/* Security note for online */}
                    {paymentMethod === 'online' && (
                        <View style={styles.securityNote}>
                            <Ionicons name="shield-checkmark" size={14} color="#16a34a" />
                            <Text style={styles.securityNoteText}>
                                256-bit encrypted · Your card details are never stored
                            </Text>
                        </View>
                    )}

                    {/* Place Order Button */}
                    <TouchableOpacity
                        style={[styles.checkoutBtn, processing && styles.disabledBtn]}
                        onPress={placeOrder}
                        disabled={processing}
                    >
                        {processing ? (
                            <ActivityIndicator color="white" />
                        ) : (
                            <Text style={styles.checkoutBtnText}>
                                {paymentMethod === 'cod' ? `Place Order · ₹${total}` : `Pay ₹${total} Online`}
                            </Text>
                        )}
                    </TouchableOpacity>

                    <View style={styles.secureRow}>
                        <Ionicons name="lock-closed" size={12} color="#94a3b8" />
                        <Text style={styles.secureText}>  Secure checkout · Powered by Razorpay</Text>
                    </View>
                </View>
                <View style={{ height: 40 }} />
            </ScrollView>

            {/* ── Razorpay WebView Modal ── */}
            <Modal
                visible={razorpayVisible}
                animationType="slide"
                onRequestClose={() => {
                    setRazorpayVisible(false);
                }}
            >
                <View style={styles.webviewContainer}>
                    <View style={styles.webviewHeader}>
                        <Text style={styles.webviewTitle}>Secure Payment</Text>
                        <TouchableOpacity
                            onPress={() => {
                                setRazorpayVisible(false);
                                Alert.alert('Cancelled', 'Payment was cancelled. Your cart is still saved.');
                            }}
                        >
                            <Ionicons name="close" size={24} color="#0f172a" />
                        </TouchableOpacity>
                    </View>
                    <View style={styles.rzpSecureBanner}>
                        <Ionicons name="shield-checkmark" size={14} color="#16a34a" />
                        <Text style={styles.rzpSecureBannerText}>  256-bit SSL secured · Powered by Razorpay</Text>
                    </View>
                    <WebView
                        source={{ html: razorpayHtml }}
                        style={styles.webview}
                        onMessage={handleRazorpayMessage}
                        javaScriptEnabled
                        domStorageEnabled
                        originWhitelist={['*']}
                        mixedContentMode="always"
                        allowsInlineMediaPlayback
                        startInLoadingState
                        renderLoading={() => (
                            <View style={styles.webviewLoading}>
                                <ActivityIndicator size="large" color="#dc2626" />
                                <Text style={{ marginTop: 12, color: '#64748b' }}>Loading payment gateway…</Text>
                            </View>
                        )}
                    />
                </View>
            </Modal>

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
                                style={[styles.input, { height: 80 }]} multiline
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
                                        keyboardType="numeric" maxLength={6} placeholder="635xxx"
                                    />
                                    {fetchingPincode && <Text style={styles.helperText}>Fetching details…</Text>}
                                </View>
                                <View style={{ flex: 1, marginLeft: 8 }}>
                                    <Text style={styles.label}>City</Text>
                                    <TextInput style={[styles.input, styles.readOnly]} value={addressForm.city} editable={false} />
                                </View>
                            </View>
                            <Text style={styles.label}>State</Text>
                            <TextInput style={[styles.input, styles.readOnly]} value={addressForm.state} editable={false} />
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
    header: { padding: 20, paddingTop: 20, backgroundColor: 'white', borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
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

    sectionHeader: { fontSize: 14, fontWeight: '700', color: '#0f172a', marginBottom: 12, marginTop: 20 },
    addressOption: { flexDirection: 'row', padding: 12, borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, marginBottom: 8 },
    selectedAddress: { borderColor: '#dc2626', backgroundColor: '#fef2f2' },
    radioOuter: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: '#94a3b8', marginRight: 12, marginTop: 2, justifyContent: 'center', alignItems: 'center' },
    radioInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#dc2626' },
    addressContent: { flex: 1 },
    addressType: { fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 2 },
    addressDetail: { color: '#0f172a', fontSize: 14 },
    addressSub: { color: '#64748b', fontSize: 12 },
    noAddressText: { color: '#64748b', fontStyle: 'italic', marginBottom: 12 },
    addAddrBtn: { padding: 12, borderWidth: 1, borderColor: '#cbd5e1', borderStyle: 'dashed', borderRadius: 8, alignItems: 'center', marginBottom: 8 },
    addAddrText: { color: '#475569', fontWeight: '600' },

    paymentOption: { flexDirection: 'row', alignItems: 'center', padding: 12, borderWidth: 1.5, borderColor: '#e2e8f0', borderRadius: 10, marginBottom: 8 },
    paymentOptionSelected: { borderColor: '#dc2626', backgroundColor: '#fef2f2' },
    paymentIcon: { fontSize: 20, marginHorizontal: 12 },
    paymentTitle: { fontWeight: '600', color: '#0f172a', fontSize: 14 },
    paymentDesc: { fontSize: 11, color: '#64748b' },
    rzpBadge: { alignItems: 'flex-end' },
    rzpBadgeText: { fontSize: 9, color: '#94a3b8' },
    rzpBadgeBrand: { fontSize: 11, fontWeight: '800', color: '#0ea5e9' },

    securityNote: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f0fdf4', padding: 10, borderRadius: 8, marginBottom: 8 },
    securityNoteText: { fontSize: 11, color: '#16a34a', flex: 1 },

    checkoutBtn: { backgroundColor: '#dc2626', padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 12 },
    disabledBtn: { opacity: 0.7 },
    checkoutBtnText: { color: 'white', fontWeight: 'bold', fontSize: 16 },
    secureRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 12 },
    secureText: { color: '#94a3b8', fontSize: 11 },

    // Razorpay WebView
    webviewContainer: { flex: 1, backgroundColor: 'white' },
    webviewHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, paddingTop: 20, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
    webviewTitle: { fontSize: 18, fontWeight: 'bold', color: '#0f172a' },
    rzpSecureBanner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f0fdf4', paddingVertical: 8 },
    rzpSecureBannerText: { fontSize: 12, color: '#16a34a', fontWeight: '500' },
    webview: { flex: 1 },
    webviewLoading: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f8fafc' },

    // Address Modal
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
    row: {},
});
