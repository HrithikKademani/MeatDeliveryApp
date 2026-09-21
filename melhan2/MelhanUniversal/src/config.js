import { Platform } from 'react-native';

// Environment-based API URL (Production-ready approach)
// For local testing, it falls back to your current Wi-Fi IP so the physical phone can reach your laptop.
const FALLBACK_LOCAL_IP = '10.87.140.154';

export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || (
    Platform.OS === 'web' 
        ? 'http://localhost:5000/api' 
        : `http://${FALLBACK_LOCAL_IP}:5000/api`
);
