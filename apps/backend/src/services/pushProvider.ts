export interface PushNotificationMessage {
  to: string;
  title: string;
  body: string;
  data: {
    type: 'DELIVERY_OFFER';
    assignmentId: string;
    orderId: string;
    pickupName: string;
    payoutAmount: number;
    expiresAt: string | null;
  };
}

export type PushSendResult =
  | { ok: true; ticketIds: string[]; invalidTokens?: string[] }
  | {
      ok: false;
      code:
        | 'PUSH_PROVIDER_UNCONFIGURED'
        | 'PUSH_THROTTLED'
        | 'INVALID_PAYLOAD'
        | 'PUSH_DELIVERY_FAILED';
      message: string;
      invalidTokens?: string[];
    };

export interface PushProvider {
  readonly isConfigured: boolean;
  sendPushNotifications(messages: PushNotificationMessage[]): Promise<PushSendResult>;
}

const EXPO_PUSH_ENDPOINT = 'https://exp.host/--/api/v2/push/send';

export function isValidExpoPushToken(token: string): boolean {
  const trimmed = (token || '').trim();
  return (
    /^ExponentPushToken\[[A-Za-z0-9_-]+\]$/.test(trimmed) ||
    /^ExpoPushToken\[[A-Za-z0-9_-]+\]$/.test(trimmed)
  );
}

/**
 * Expo Push API transport.
 * Fails safely when EXPO_PUSH_ACCESS_TOKEN is not configured and never logs tokens or PII.
 */
export function createPushProvider(
  accessToken: string = (process.env.EXPO_PUSH_ACCESS_TOKEN || '').trim(),
  fetchImpl: typeof fetch = fetch,
): PushProvider {
  const cleanToken = accessToken.trim();
  const isConfigured = Boolean(cleanToken);

  return {
    isConfigured,
    async sendPushNotifications(messages) {
      if (!isConfigured) {
        return {
          ok: false,
          code: 'PUSH_PROVIDER_UNCONFIGURED',
          message: 'Push notification provider is not configured.',
        };
      }
      if (messages.length === 0) {
        return { ok: true, ticketIds: [] };
      }

      for (const msg of messages) {
        if (
          !isValidExpoPushToken(msg.to) ||
          !msg.title?.trim() ||
          !msg.body?.trim() ||
          msg.data?.type !== 'DELIVERY_OFFER' ||
          !msg.data?.assignmentId?.trim()
        ) {
          return {
            ok: false,
            code: 'INVALID_PAYLOAD',
            message: 'Push message contains an invalid Expo token or payload.',
          };
        }
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10_000);

      try {
        const response = await fetchImpl(EXPO_PUSH_ENDPOINT, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Accept-Encoding': 'gzip, deflate',
            'Content-Type': 'application/json',
            Authorization: `Bearer ${cleanToken}`,
          },
          body: JSON.stringify(
            messages.map((m) => ({
              to: m.to,
              sound: 'default',
              channelId: 'delivery-offers',
              title: m.title,
              body: m.body,
              data: m.data,
            })),
          ),
          signal: controller.signal,
        });

        if (response.status === 429) {
          return {
            ok: false,
            code: 'PUSH_THROTTLED',
            message: 'Expo Push API rate limit exceeded. Retry later.',
          };
        }

        const json = (await response.json().catch(() => ({}))) as {
          data?: Array<{
            status?: string;
            id?: string;
            message?: string;
            details?: { error?: string };
          }>;
          errors?: Array<{ message?: string }>;
        };

        if (!response.ok) {
          return {
            ok: false,
            code: 'PUSH_DELIVERY_FAILED',
            message:
              json.errors?.[0]?.message ||
              `Expo Push API request failed (HTTP ${response.status}).`,
          };
        }

        const tickets = Array.isArray(json.data) ? json.data : [];
        const ticketIds: string[] = [];
        const invalidTokens: string[] = [];

        tickets.forEach((ticket, idx) => {
          if (ticket.status === 'ok' && ticket.id) {
            ticketIds.push(ticket.id);
          } else if (ticket.details?.error === 'DeviceNotRegistered') {
            invalidTokens.push(messages[idx].to);
          }
        });

        if (ticketIds.length === 0 && tickets.length > 0) {
          return {
            ok: false,
            code: 'PUSH_DELIVERY_FAILED',
            message: tickets[0]?.message || 'Push delivery failed for all recipients.',
            invalidTokens,
          };
        }

        return {
          ok: true,
          ticketIds,
          ...(invalidTokens.length > 0 ? { invalidTokens } : {}),
        };
      } catch {
        return {
          ok: false,
          code: 'PUSH_DELIVERY_FAILED',
          message: 'Network error while contacting Expo Push API.',
        };
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
