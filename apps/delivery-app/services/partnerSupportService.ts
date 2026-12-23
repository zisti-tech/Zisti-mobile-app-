import type { ApiClientResult } from './apiClient';

export type SupportCategory =
  | 'ACCOUNT'
  | 'KYC'
  | 'PAYMENTS'
  | 'DELIVERY'
  | 'TECHNICAL_ISSUES'
  | 'OTHER';

export type SupportTicketStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';

export interface SupportTicketItem {
  id: string;
  category: SupportCategory;
  subject: string;
  description: string;
  assignmentId: string | null;
  status: SupportTicketStatus;
  adminNotes: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

export interface SosRequestItem {
  id: string;
  assignmentId: string | null;
  latitude: number | null;
  longitude: number | null;
  note: string | null;
  status: string;
  providerDispatched: boolean;
  providerReference: string | null;
  createdAt: string;
}

const SUPPORT_UNAVAILABLE_MESSAGE =
  'Partner support and SOS are not yet supported by the cloud backend.';

function supportUnavailable<T>(): Promise<ApiClientResult<T>> {
  return Promise.resolve({
    ok: false,
    error: {
      status: 503,
      code: 'BACKEND_UNAVAILABLE',
      message: SUPPORT_UNAVAILABLE_MESSAGE,
    },
  });
}

export function getPartnerSupportApiBaseUrl(): string {
  return '';
}

export const partnerSupportService = {
  listTickets: (_accessToken: string | null) =>
    supportUnavailable<{ tickets: SupportTicketItem[] }>(),

  createTicket: (
    _accessToken: string | null,
    _payload: {
      category: SupportCategory;
      subject: string;
      description: string;
      assignmentId?: string;
    },
  ) => supportUnavailable<{ ticket: SupportTicketItem }>(),

  getActiveSos: (_accessToken: string | null) =>
    supportUnavailable<{ sosRequest: SosRequestItem | null }>(),

  triggerSos: (
    _accessToken: string | null,
    _payload: {
      assignmentId?: string;
      latitude?: number;
      longitude?: number;
      note?: string;
    },
  ) =>
    supportUnavailable<{
      sosRequest: SosRequestItem;
      providerDispatched: boolean;
      providerCode?: string;
      message: string;
    }>(),
};
