import { View, Text, StyleSheet } from 'react-native';

export default function AdminSettings() {
    return (
        <View style={styles.container}>
            <Text style={styles.text}>Admin Settings (Placeholder)</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    text: { fontSize: 18, color: '#64748b' }
});

