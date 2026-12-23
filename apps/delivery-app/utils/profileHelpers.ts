import type { PartnerUser } from '../services/partnerSessionStorage';
import { getPartnerInitials } from './deliveryUiHelpers';
import { PartnerBankSummary, sanitizeBankSummary } from './earningsHelpers';
import type { VehicleType } from './onboardingValidation';
import {
  PartnerAccountStatus,
  getPartnerApprovalCopy,
} from './partnerAuthValidation';

export type DocumentVerificationStatus =
  | 'NOT_UPLOADED'
  | 'UPLOADED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'EXPIRED';

export type ProfileDocumentKey =
  | 'DRIVING_LICENCE'
  | 'REGISTRATION_CERTIFICATE'
  | 'VEHICLE_INSURANCE'
  | 'PERMIT'
  | 'PROFILE_PHOTO';

export interface ProfileDocumentItem {
  key: ProfileDocumentKey;
  label: string;
  status: DocumentVerificationStatus;
  expiryDate?: string;
  rejectionReason?: string;
}

export interface RemotePartnerProfileDetails {
  dob?: string;
  address?: string;
  vehicle?: {
    vehicleType: VehicleType;
    registrationNumber?: string;
    manufacturer?: string;
    model?: string;
    color?: string;
    verificationStatus?: DocumentVerificationStatus;
  } | null;
  documents?: Partial<
    Record<
      ProfileDocumentKey,
      {
        status: DocumentVerificationStatus;
        expiryDate?: string;
        rejectionReason?: string;
      }
    >
  >;
  bankAccount?: {
    bankName: string;
    accountNumber: string;
    ifscCode?: string;
    verificationStatus?: 'UNCONFIGURED' | 'PENDING' | 'VERIFIED' | 'REJECTED';
  } | null;
}

export interface ProfileViewModel {
  isDevPreview: boolean;
  isSignedIn: boolean;
  header: {
    name: string;
    initials: string;
    avatarUrl: string | null;
    phone: string | null;
    partnerId: string | null;
    accountStatus: PartnerAccountStatus | null;
    statusTitle: string;
    statusTone: 'info' | 'warning' | 'danger' | 'success' | 'neutral';
  };
  personal: {
    fullName: string | null;
    mobileNumber: string | null;
    mobileVerified: boolean;
    email: string | null;
    dob: string | null;
    address: string | null;
  };
  vehicle: {
    available: boolean;
    vehicleType: VehicleType | null;
    registrationNumber: string | null;
    makeAndModel: string | null;
    color: string | null;
    verificationStatus: DocumentVerificationStatus | null;
  };
  documents: ProfileDocumentItem[];
  bank: {
    summary: PartnerBankSummary | null;
    verificationStatus: 'UNCONFIGURED' | 'PENDING' | 'VERIFIED' | 'REJECTED';
  };
  canOpenOnboarding: boolean;
}

export function isDocumentExpired(
  expiryDate?: string,
  now: Date = new Date(),
): boolean {
  if (!expiryDate || !expiryDate.trim()) return false;
  const trimmed = expiryDate.trim();
  const ddmmyyyy = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  let parsed: Date;
  if (ddmmyyyy) {
    parsed = new Date(
      Number(ddmmyyyy[3]),
      Number(ddmmyyyy[2]) - 1,
      Number(ddmmyyyy[1]),
    );
  } else {
    parsed = new Date(trimmed);
  }
  if (Number.isNaN(parsed.getTime())) return false;
  const endOfDay = new Date(
    parsed.getFullYear(),
    parsed.getMonth(),
    parsed.getDate(),
    23,
    59,
    59,
  );
  return endOfDay.getTime() < now.getTime();
}

export function resolveDocumentStatus(
  status?: DocumentVerificationStatus | null,
  expiryDate?: string,
  now: Date = new Date(),
): DocumentVerificationStatus {
  if (!status || status === 'NOT_UPLOADED') {
    return 'NOT_UPLOADED';
  }
  if (isDocumentExpired(expiryDate, now)) {
    return 'EXPIRED';
  }
  return status;
}

const DOCUMENT_DEFINITIONS: { key: ProfileDocumentKey; label: string }[] = [
  { key: 'DRIVING_LICENCE', label: 'Driving Licence' },
  { key: 'REGISTRATION_CERTIFICATE', label: 'Registration Certificate (RC)' },
  { key: 'VEHICLE_INSURANCE', label: 'Vehicle Insurance' },
  { key: 'PERMIT', label: 'Commercial Permit (if applicable)' },
  { key: 'PROFILE_PHOTO', label: 'Profile Photograph' },
];

export function buildProfileViewModel(params: {
  partner: PartnerUser | null;
  isAuthenticated: boolean;
  isGuestPreview?: boolean;
  isDevMode?: boolean;
  remoteProfile?: RemotePartnerProfileDetails | null;
  now?: Date;
}): ProfileViewModel {
  const {
    partner,
    isAuthenticated,
    remoteProfile,
    now = new Date(),
  } = params;

  const isDevPreview = false;
  const safePartner = partner?.id === 'dev-preview' ? null : partner;
  const isSignedIn = Boolean(isAuthenticated && safePartner);

  const name = safePartner?.name || 'Partner Not Signed In';

  const partnerId = isSignedIn && safePartner?.id ? safePartner.id : null;

  const accountStatus = isSignedIn && safePartner ? safePartner.accountStatus : null;
  const statusCopy = accountStatus
    ? getPartnerApprovalCopy(accountStatus)
    : { title: 'Not Signed In', tone: 'neutral' as const };

  const rawVehicle = isSignedIn ? remoteProfile?.vehicle ?? null : null;
  const makeAndModel = rawVehicle
    ? [rawVehicle.manufacturer, rawVehicle.model]
        .filter((part): part is string => Boolean(part && part.trim()))
        .join(' ') || null
    : null;

  const documents: ProfileDocumentItem[] = DOCUMENT_DEFINITIONS.map((def) => {
    const remoteDoc = isSignedIn ? remoteProfile?.documents?.[def.key] : undefined;
    return {
      key: def.key,
      label: def.label,
      status: resolveDocumentStatus(remoteDoc?.status, remoteDoc?.expiryDate, now),
      expiryDate: remoteDoc?.expiryDate,
      rejectionReason: remoteDoc?.rejectionReason,
    };
  });

  const bankSummary = isSignedIn
    ? sanitizeBankSummary(remoteProfile?.bankAccount ?? null)
    : null;
  const bankStatus =
    isSignedIn && remoteProfile?.bankAccount?.verificationStatus
      ? remoteProfile.bankAccount.verificationStatus
      : bankSummary
      ? 'PENDING'
      : 'UNCONFIGURED';

  const canOpenOnboarding = Boolean(
    isSignedIn &&
      accountStatus &&
      (accountStatus === 'REGISTERED' ||
        accountStatus === 'DOCUMENTS_PENDING' ||
        accountStatus === 'REJECTED'),
  );

  return {
    isDevPreview,
    isSignedIn,
    header: {
      name,
      initials: getPartnerInitials(safePartner?.name),
      avatarUrl: isSignedIn ? safePartner?.avatarUrl ?? null : null,
      phone: isSignedIn ? safePartner?.phone ?? null : null,
      partnerId,
      accountStatus,
      statusTitle: statusCopy.title,
      statusTone: statusCopy.tone,
    },
    personal: {
      fullName: isSignedIn ? safePartner?.name ?? null : null,
      mobileNumber: isSignedIn ? safePartner?.phone ?? null : null,
      mobileVerified: Boolean(isSignedIn && safePartner?.phone),
      email: isSignedIn ? safePartner?.email ?? null : null,
      dob: isSignedIn ? remoteProfile?.dob ?? null : null,
      address: isSignedIn ? remoteProfile?.address ?? null : null,
    },
    vehicle: {
      available: Boolean(rawVehicle),
      vehicleType: rawVehicle?.vehicleType ?? null,
      registrationNumber: rawVehicle?.registrationNumber ?? null,
      makeAndModel,
      color: rawVehicle?.color ?? null,
      verificationStatus: rawVehicle?.verificationStatus ?? null,
    },
    documents,
    bank: {
      summary: bankSummary,
      verificationStatus: bankStatus,
    },
    canOpenOnboarding,
  };
}
