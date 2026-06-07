import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';
import { Alert } from 'react-native';

const CartContext = createContext({});

export const useCart = () => useContext(CartContext);

export const CartProvider = ({ children }) => {
    const { user } = useAuth();
    const [cartItems, setCartItems] = useState([]);
    const [loading, setLoading] = useState(false);
    const [cartCount, setCartCount] = useState(0);

    // Fetch Cart
    const fetchCart = async () => {
        if (!user) {
            setCartItems([]);
            setCartCount(0);
            return;
        }

        try {
            setLoading(true);
            const { data, error } = await supabase
                .from('cart')
                .select(`
                    id, 
                    quantity,
                    variation:product_variations (
                        id,
                        weight,
                        price,
                        stock_quantity,
                        product:products (
                            id,
                            name,
                            image_url,
                            description
                        )
                    )
                `)
                .eq('user_id', user.id)
                .order('created_at', { ascending: false });

            if (error) throw error;

            // Format Data
            const formatted = data.map(item => ({
                id: item.id,
                quantity: item.quantity,
                variation_id: item.variation?.id,
                name: item.variation?.product?.name || 'Unknown Product',
                image_url: item.variation?.product?.image_url,
                description: item.variation?.product?.description,
                weight: item.variation?.weight,
                price: item.variation?.price || 0,
                stock: item.variation?.stock_quantity || 0
            }));

            setCartItems(formatted);
            setCartCount(formatted.reduce((sum, item) => sum + item.quantity, 0));

        } catch (error) {
            console.error('Cart fetch error:', error);
        } finally {
            setLoading(false);
        }
    };

    // Initial Fetch
    useEffect(() => {
        fetchCart();
    }, [user]);

    // Add to Cart
    const addToCart = async (variationId, quantity = 1) => {
        if (!user) {
            Alert.alert('Please login to add to cart');
            return false;
        }

        try {
            // Check existing
            const existing = cartItems.find(item => item.variation_id === variationId);

            if (existing) {
                const newQty = existing.quantity + quantity;
                await updateQuantity(existing.id, newQty);
            } else {
                // Insert new
                const { error } = await supabase
                    .from('cart')
                    .insert({
                        user_id: user.id,
                        variation_id: variationId,
                        quantity: quantity
                    });
                if (error) throw error;
                await fetchCart(); // Refresh
            }
            return true;
        } catch (error) {
            console.error('Add to cart error:', error);
            Alert.alert('Failed to add to cart', error?.message || JSON.stringify(error) || 'Unknown error occurred.');
            return false;
        }
    };

    // Update Quantity
    const updateQuantity = async (cartId, quantity) => {
        try {
            if (quantity < 1) {
                await removeFromCart(cartId);
                return;
            }

            // Optimistic update
            setCartItems(prev => prev.map(item =>
                item.id === cartId ? { ...item, quantity } : item
            ));
            setCartCount(prev => {
                const item = cartItems.find(i => i.id === cartId);
                const diff = quantity - (item?.quantity || 0);
                return prev + diff;
            });

            const { error } = await supabase
                .from('cart')
                .update({ quantity })
                .eq('id', cartId);

            if (error) throw error;
        } catch (error) {
            console.error('Update quantity error:', error);
            fetchCart(); // Revert
        }
    };

    // Remove Item
    const removeFromCart = async (cartId) => {
        try {
            // Optimistic
            setCartItems(prev => prev.filter(item => item.id !== cartId));
            alert('Item removed');

            const { error } = await supabase
                .from('cart')
                .delete()
                .eq('id', cartId);

            if (error) throw error;
            fetchCart();
        } catch (error) {
            console.error('Remove error:', error);
            fetchCart();
        }
    };

    const clearCart = async () => {
        try {
            setCartItems([]);
            setCartCount(0);
            await supabase.from('cart').delete().eq('user_id', user.id);
        } catch (error) {
            console.error('Clear cart error:', error);
            fetchCart();
        }
    };

    return (
        <CartContext.Provider value={{
            cartItems,
            cartCount,
            loading,
            addToCart,
            updateQuantity,
            removeFromCart,
            clearCart,
            refreshCart: fetchCart
        }}>
            {children}
        </CartContext.Provider>
    );
};
