import type { EarningsPeriod, RemoteEarningsPayload } from '../utils/earningsHelpers';

export type EarningsFetchResult =
  | { ok: true; data: RemoteEarningsPayload }
  | { ok: false; code: 'BACKEND_UNAVAILABLE' | 'UNAUTHORIZED' | 'ERROR'; message: string };

export function getEarningsApiBaseUrl(): string {
  return '';
}

export const partnerEarningsService = {
  /**
   * The existing Zisti cloud backend does not provide a dedicated rider
   * earnings or payout API. Fail cleanly without inventing endpoints or
   * deriving rider earnings from customer delivery fees.
   */
  fetchEarningsDashboard: async (params: {
    accessToken: string | null;
    period: EarningsPeriod;
  }): Promise<EarningsFetchResult> => {
    if (!params.accessToken) {
      return {
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'Sign in to view delivery information.',
      };
    }
    return {
      ok: false,
      code: 'BACKEND_UNAVAILABLE',
      message:
        'Rider earnings and payout details are not yet supported by the cloud backend.',
    };
  },
};
