import { Slot } from 'expo-router';
import { AuthProvider } from '../src/context/AuthContext';
import { CartProvider } from '../src/context/CartContext';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

export default function RootLayout() {
    return (
        <SafeAreaProvider>
            <AuthProvider>
                <CartProvider>
                    <SafeAreaView style={{ flex: 1 }} edges={['top', 'left', 'right']}>
                        <Slot />
                    </SafeAreaView>
                </CartProvider>
            </AuthProvider>
        </SafeAreaProvider>
    );
}
