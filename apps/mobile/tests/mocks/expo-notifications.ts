export const AndroidImportance = { MAX: 5, HIGH: 4 };
export const AndroidNotificationVisibility = { PUBLIC: 1 };
export const setNotificationHandler = () => {};
export const getPermissionsAsync = async () => ({ granted: true });
export const requestPermissionsAsync = async () => ({ granted: true });
export const setNotificationChannelAsync = async () => null;
export const getDevicePushTokenAsync = async () => ({ type: 'android', data: 'test-fcm-token' });
export const addNotificationReceivedListener = () => ({ remove: () => {} });
