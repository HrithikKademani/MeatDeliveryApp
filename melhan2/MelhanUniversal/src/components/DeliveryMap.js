import { Platform } from 'react-native';

// Dispatcher to handle Web (React-Leaflet) and Native (WebView/Native-Maps)
let DeliveryMap;

if (Platform.OS === 'web') {
    DeliveryMap = require('./DeliveryMap.web').default;
} else {
    // Keep using the robust WebView-based solution for native to ensure FREE maps work everywhere
    DeliveryMap = require('./DeliveryMap.native').default;
}

export default DeliveryMap;
