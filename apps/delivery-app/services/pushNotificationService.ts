import { Platform } from 'react-native';

export interface OfferNotificationPayload {
  type: 'DELIVERY_OFFER';
  assignmentId: string;
  orderId?: string;
}

interface ExpoNotificationsLike {
  setNotificationHandler?: (handler: {
    handleNotification: () => Promise<{
      shouldShowAlert: boolean;
      shouldPlaySound: boolean;
      shouldSetBadge: boolean;
    }>;
  }) => void;
  setNotificationChannelAsync?: (
    channelId: string,
    channel: { name: string; importance: number },
  ) => Promise<void>;
  getPermissionsAsync?: () => Promise<{ status: string }>;
  requestPermissionsAsync?: () => Promise<{ status: string }>;
  getExpoPushTokenAsync?: () => Promise<{ data: string }>;
  addPushTokenListener?: (cb: (token: { data: string }) => void) => { remove: () => void };
  addNotificationReceivedListener?: (
    cb: (notification: { request?: { content?: { data?: unknown } } }) => void,
  ) => { remove: () => void };
  addNotificationResponseReceivedListener?: (
    cb: (response: { notification?: { request?: { content?: { data?: unknown } } } }) => void,
  ) => { remove: () => void };
  getLastNotificationResponseAsync?: () => Promise<{
    notification?: { request?: { content?: { data?: unknown } } };
  } | null>;
}

let activePushToken: string | null = null;

function getNotificationsModule(): ExpoNotificationsLike | null {
  try {
    // Loaded dynamically so missing optional package fails gracefully without crashing
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-notifications') as ExpoNotificationsLike;
  } catch {
    return null;
  }
}

export function parseOfferNotificationPayload(
  raw: unknown,
): OfferNotificationPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (obj.type !== 'DELIVERY_OFFER') return null;
  if (typeof obj.assignmentId !== 'string' || !obj.assignmentId.trim()) return null;

  return {
    type: 'DELIVERY_OFFER',
    assignmentId: obj.assignmentId.trim(),
    orderId: typeof obj.orderId === 'string' ? obj.orderId.trim() : undefined,
  };
}

export async function registerPartnerPushToken(_params: {
  accessToken: string | null;
  pushToken: string;
}): Promise<{ ok: boolean; message?: string }> {
  return {
    ok: false,
    message: 'Push token registration is not yet supported by the cloud backend.',
  };
}

export async function unregisterCurrentPushToken(
  _accessToken: string | null,
): Promise<void> {
  activePushToken = null;
}

export async function initAndRegisterExpoPush(
  accessToken: string | null,
): Promise<{ ok: boolean; reason?: string }> {
  const Notifications = getNotificationsModule();
  if (!Notifications) {
    return { ok: false, reason: 'EXPO_NOTIFICATIONS_UNAVAILABLE' };
  }

  Notifications.setNotificationHandler?.({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync?.('delivery-offers', {
      name: 'Delivery Offers',
      importance: 4,
    });
  }

  const existing = await Notifications.getPermissionsAsync?.();
  let finalStatus = existing?.status;
  if (finalStatus !== 'granted') {
    const req = await Notifications.requestPermissionsAsync?.();
    finalStatus = req?.status;
  }
  if (finalStatus !== 'granted') {
    return { ok: false, reason: 'PERMISSION_DENIED' };
  }

  const tokenRes = await Notifications.getExpoPushTokenAsync?.();
  if (!tokenRes?.data) {
    return { ok: false, reason: 'TOKEN_UNAVAILABLE' };
  }

  const reg = await registerPartnerPushToken({
    accessToken,
    pushToken: tokenRes.data,
  });
  return reg.ok ? { ok: true } : { ok: false, reason: reg.message };
}

export function subscribeToOfferNotifications(params: {
  accessToken: string | null;
  onOfferReceived: (payload: OfferNotificationPayload) => void;
  onOfferTapped: (payload: OfferNotificationPayload) => void;
}): () => void {
  const Notifications = getNotificationsModule();
  if (!Notifications) {
    return () => {};
  }

  const tokenSub = Notifications.addPushTokenListener?.((next) => {
    if (next?.data) {
      void registerPartnerPushToken({
        accessToken: params.accessToken,
        pushToken: next.data,
      });
    }
  });

  const recvSub = Notifications.addNotificationReceivedListener?.((notification) => {
    const parsed = parseOfferNotificationPayload(notification?.request?.content?.data);
    if (parsed) {
      params.onOfferReceived(parsed);
    }
  });

  const respSub = Notifications.addNotificationResponseReceivedListener?.((response) => {
    const parsed = parseOfferNotificationPayload(
      response?.notification?.request?.content?.data,
    );
    if (parsed) {
      params.onOfferTapped(parsed);
    }
  });

  // Handle notification tap that launched the app from a killed/background state
  void Notifications.getLastNotificationResponseAsync?.().then((response) => {
    const parsed = parseOfferNotificationPayload(
      response?.notification?.request?.content?.data,
    );
    if (parsed) {
      params.onOfferTapped(parsed);
    }
  });

  return () => {
    tokenSub?.remove();
    recvSub?.remove();
    respSub?.remove();
  };
}
