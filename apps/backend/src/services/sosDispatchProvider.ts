export type SosDispatchResult =
  | { ok: true; providerReference: string }
  | { ok: false; code: 'SOS_PROVIDER_UNCONFIGURED' | 'SOS_PROVIDER_FAILED'; message: string };

export interface SosDispatchProvider {
  readonly isConfigured: boolean;
  dispatchSos(params: {
    sosId: string;
    partnerId: string;
    latitude?: number | null;
    longitude?: number | null;
  }): Promise<SosDispatchResult>;
}

/**
 * External emergency response provider boundary.
 * Fails safely when no emergency dispatch provider is configured so the backend never
 * claims police, ambulance, or response teams were contacted.
 */
export function createSosDispatchProvider(
  endpoint: string = (process.env.SOS_PROVIDER_URL || '').trim(),
  apiKey: string = (process.env.SOS_PROVIDER_API_KEY || '').trim(),
): SosDispatchProvider {
  const isConfigured = Boolean(endpoint && apiKey);

  return {
    isConfigured,
    async dispatchSos() {
      return {
        ok: false,
        code: 'SOS_PROVIDER_UNCONFIGURED',
        message:
          'No external emergency response provider is configured. Call local emergency services directly if in immediate danger.',
      };
    },
  };
}
