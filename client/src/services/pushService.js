import { api } from './api';

const urlBase64ToUint8Array = (base64String) => {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
};

export const isPushSupported = () =>
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  'PushManager' in window &&
  'Notification' in window;

export const getPushState = async () => {
  if (!isPushSupported()) {
    return { supported: false, configured: false, permission: 'unsupported', subscribed: false };
  }

  const permission = Notification.permission;
  let configured = false;
  try {
    const res = await api.get('/notifications/vapid-public-key');
    configured = Boolean(res.data?.configured && res.data?.publicKey);
  } catch {
    configured = false;
  }

  let subscribed = false;
  try {
    const registration = await navigator.serviceWorker.getRegistration('/sw.js');
    if (registration) {
      const sub = await registration.pushManager.getSubscription();
      subscribed = Boolean(sub);
    }
  } catch {
    subscribed = false;
  }

  return { supported: true, configured, permission, subscribed };
};

export const subscribeToPush = async () => {
  if (!isPushSupported()) {
    throw new Error('This browser does not support push notifications.');
  }

  const keyRes = await api.get('/notifications/vapid-public-key');
  const publicKey = keyRes.data?.publicKey;
  if (!keyRes.data?.configured || !publicKey) {
    throw new Error('Push notifications are not configured on the server yet.');
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error(
      permission === 'denied'
        ? 'Notifications are blocked. Allow them in your browser site settings.'
        : 'Notification permission was dismissed.'
    );
  }

  const registration = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;

  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    });
  }

  await api.post('/notifications/push-subscribe', subscription.toJSON());
  return true;
};

export const unsubscribeFromPush = async () => {
  if (!isPushSupported()) return false;
  const registration = await navigator.serviceWorker.getRegistration('/sw.js');
  if (!registration) return false;
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription) return false;

  const endpoint = subscription.endpoint;
  await subscription.unsubscribe();
  await api.post('/notifications/push-unsubscribe', { endpoint }).catch(() => {});
  return true;
};

export const sendTestPushNotification = async () => {
  await api.post('/notifications/push-test');
};
