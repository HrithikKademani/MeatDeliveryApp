import { useState, useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';

try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
} catch (e) {
  console.log("Could not set notification handler", e);
}

export const usePushNotifications = () => {
  const [fcmToken, setFcmToken] = useState('');
  const notificationListener = useRef();
  const responseListener = useRef();

  useEffect(() => {
    registerForPushNotificationsAsync().then(token => {
      if (token) setFcmToken(token);
    });

    notificationListener.current = Notifications.addNotificationReceivedListener(notification => {
      console.log('Notification received in foreground:', notification);
    });

    responseListener.current = Notifications.addNotificationResponseReceivedListener(response => {
      console.log('Notification tapped:', response);
      const data = response.notification.request.content.data;
      if (data) {
        import('expo-router').then(({ router }) => {
          if (data.type === 'new_order' || data.type === 'delivery_assigned') {
            // Check current user role via async storage or assume they are on the correct dashboard
            // For now, let's route to the general order details if we have an order_id.
            // Both Admin and Delivery boy have their own flows, but if we can't tell easily here,
            // we'll rely on the dashboard tabs. 
            // A safer approach: If it's a new order, it's for Admin. If delivery assigned, it's for Delivery Boy.
            if (data.type === 'new_order') {
              router.push('/(admin)'); // Routes to admin dashboard
            } else if (data.type === 'delivery_assigned') {
              router.push('/(delivery)'); // Routes to delivery dashboard
            }
          }
        });
      }
    });

    return () => {
      if (notificationListener.current) {
        Notifications.removeNotificationSubscription(notificationListener.current);
      }
      if (responseListener.current) {
        Notifications.removeNotificationSubscription(responseListener.current);
      }
    };
  }, []);

  async function registerForPushNotificationsAsync() {
    let token;
    const isExpoGo = Constants.executionEnvironment === 'storeClient' || Constants.appOwnership === 'expo';

    if (isExpoGo) {
      console.log('Testing in Expo Go. Custom notification sounds will be replaced with the default sound.');
    }

    try {
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('orders-2', {
          name: 'New Orders',
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#dc2626',
          sound: isExpoGo ? 'default' : 'ring.wav',
        });
      }

      if (Device.isDevice) {
        const { status: existingStatus } = await Notifications.getPermissionsAsync();
        let finalStatus = existingStatus;
        if (existingStatus !== 'granted') {
          const { status } = await Notifications.requestPermissionsAsync();
          finalStatus = status;
        }
        if (finalStatus !== 'granted') {
          console.log('Failed to get push token for push notification!');
          return null;
        }
        
        // Use getDevicePushTokenAsync for direct raw FCM token
        token = (await Notifications.getDevicePushTokenAsync()).data;
        console.log("Raw FCM Device Token:", token);
      } else {
        console.log('Must use physical device for Push Notifications');
      }
    } catch (e) {
      console.warn("Push notification setup error:", e.message);
    }

    return token;
  }

  return { fcmToken };
};
