import type { PartnerAccountStatus } from '../utils/partnerAuthValidation';
import type {
  BankPayoutData,
  DocumentSlotKey,
  DrivingLicenceData,
  PersonalInfoData,
  SelectedDocumentFile,
  VehicleDetailsData,
} from '../utils/onboardingValidation';

export interface OnboardingSubmissionPayload {
  personalInfo: PersonalInfoData;
  vehicleDetails: VehicleDetailsData;
  drivingLicence: DrivingLicenceData;
  bankDetails: Omit<BankPayoutData, 'confirmAccountNumber'>;
  documentSlots: DocumentSlotKey[];
}

export interface OnboardingStatusPayload {
  accountStatus: PartnerAccountStatus;
  rejectionReasons?: string[];
  updatedAt?: string;
}

export type OnboardingServiceResult<T = void> =
  | { ok: true; data: T; message?: string }
  | {
      ok: false;
      code: 'ENDPOINT_NOT_CONFIGURED' | 'REJECTED' | 'NETWORK_ERROR' | 'UNAUTHORIZED';
      message: string;
    };

export function getOnboardingApiBaseUrl(): string {
  return (process.env.EXPO_PUBLIC_PARTNER_ONBOARDING_API_URL || '')
    .trim()
    .replace(/\/$/, '');
}

async function requestOnboardingApi<T>(
  path: string,
  options: {
    method: 'GET' | 'POST';
    accessToken: string | null;
    body?: Record<string, unknown>;
  }
): Promise<OnboardingServiceResult<T>> {
  const baseUrl = getOnboardingApiBaseUrl();
  if (!baseUrl) {
    return {
      ok: false,
      code: 'ENDPOINT_NOT_CONFIGURED',
      message:
        'Partner onboarding backend is not configured yet. Submission and document verification require a live backend.',
    };
  }

  if (!options.accessToken) {
    return {
      ok: false,
      code: 'UNAUTHORIZED',
      message: 'Authentication token is required.',
    };
  }

  try {
    const response = await fetch(`${baseUrl}${path}`, {
      method: options.method,
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${options.accessToken}`,
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });

    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (response.ok) {
      return {
        ok: true,
        data: data as T,
        message: typeof data.message === 'string' ? data.message : undefined,
      };
    }

    const nestedError =
      data.error && typeof data.error === 'object'
        ? (data.error as Record<string, unknown>)
        : null;
    const errMsg =
      typeof nestedError?.message === 'string'
        ? nestedError.message
        : typeof data.message === 'string'
        ? data.message
        : typeof data.error === 'string'
        ? data.error
        : `Request failed (HTTP ${response.status}).`;

    return {
      ok: false,
      code: response.status === 401 ? 'UNAUTHORIZED' : 'REJECTED',
      message: errMsg,
    };
  } catch {
    return {
      ok: false,
      code: 'NETWORK_ERROR',
      message: 'Network error while contacting partner onboarding service.',
    };
  }
}

export const onboardingService = {
  fetchOnboardingProfile: (params: { accessToken: string | null }) =>
    requestOnboardingApi<Record<string, unknown>>('/partner/onboarding', {
      method: 'GET',
      accessToken: params.accessToken,
    }),

  saveOnboardingDetails: (params: {
    accessToken: string | null;
    payload: Partial<OnboardingSubmissionPayload>;
  }) =>
    requestOnboardingApi<{ saved: boolean }>('/partner/onboarding/draft', {
      method: 'POST',
      accessToken: params.accessToken,
      body: params.payload as unknown as Record<string, unknown>,
    }),

  uploadPartnerDocument: async (params: {
    accessToken: string | null;
    slot: DocumentSlotKey;
    file: SelectedDocumentFile;
  }): Promise<OnboardingServiceResult<{ documentId: string; status: string }>> => {
    const baseUrl = getOnboardingApiBaseUrl();
    if (!baseUrl) {
      return {
        ok: false,
        code: 'ENDPOINT_NOT_CONFIGURED',
        message: 'Document upload backend is not configured yet.',
      };
    }
    if (!params.accessToken) {
      return { ok: false, code: 'UNAUTHORIZED', message: 'Authentication required.' };
    }

    try {
      const formData = new FormData();
      formData.append('slot', params.slot);
      formData.append('file', {
        uri: params.file.uri,
        name: params.file.name,
        type: params.file.mimeType,
      } as unknown as Blob);

      const response = await fetch(`${baseUrl}/partner/onboarding/documents`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${params.accessToken}` },
        body: formData,
      });
      const data = (await response.json().catch(() => ({}))) as {
        documentId?: string;
        status?: string;
        message?: string;
      };
      if (!response.ok || !data.documentId) {
        return {
          ok: false,
          code: 'REJECTED',
          message: data.message || `Document upload failed (HTTP ${response.status}).`,
        };
      }
      return {
        ok: true,
        data: { documentId: data.documentId, status: data.status || 'UPLOADED' },
      };
    } catch {
      return {
        ok: false,
        code: 'NETWORK_ERROR',
        message: 'Network error while uploading document.',
      };
    }
  },

  submitOnboarding: (params: {
    accessToken: string | null;
    payload: OnboardingSubmissionPayload;
  }) =>
    requestOnboardingApi<OnboardingStatusPayload>('/partner/onboarding/submit', {
      method: 'POST',
      accessToken: params.accessToken,
      body: params.payload as unknown as Record<string, unknown>,
    }),

  fetchOnboardingStatus: (params: { accessToken: string | null }) =>
    requestOnboardingApi<OnboardingStatusPayload>('/partner/onboarding/status', {
      method: 'GET',
      accessToken: params.accessToken,
    }),

  fetchRejectionReasons: (params: { accessToken: string | null }) =>
    requestOnboardingApi<{ reasons: string[] }>('/partner/onboarding/rejections', {
      method: 'GET',
      accessToken: params.accessToken,
    }),

  resubmitCorrectedDocuments: (params: {
    accessToken: string | null;
    slots: DocumentSlotKey[];
  }) =>
    requestOnboardingApi<OnboardingStatusPayload>('/partner/onboarding/resubmit', {
      method: 'POST',
      accessToken: params.accessToken,
      body: { slots: params.slots },
    }),
};
