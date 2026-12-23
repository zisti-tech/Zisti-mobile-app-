import type {
  BankPayoutData,
  DocumentSlotKey,
  DrivingLicenceData,
  PersonalInfoData,
  VehicleDetailsData,
  VehicleType,
} from './onboardingValidation';

export interface OnboardingDirtySections {
  personal: boolean;
  vehicle: boolean;
  licence: boolean;
  bank: boolean;
}

export interface RemoteDocumentStatusMeta {
  slotKey: DocumentSlotKey;
  status: string;
  mimeType?: string;
  sizeBytes?: number;
  rejectionReason?: string | null;
}

export interface HydratedOnboardingResult {
  personalInfo: PersonalInfoData;
  vehicleDetails: VehicleDetailsData;
  drivingLicence: DrivingLicenceData;
  bankDetails: BankPayoutData;
  remoteDocuments: Partial<Record<DocumentSlotKey, RemoteDocumentStatusMeta>>;
  remoteRejectionReasons: string[];
}

export function mergeOnboardingDraft(params: {
  currentPersonal: PersonalInfoData;
  currentVehicle: VehicleDetailsData;
  currentLicence: DrivingLicenceData;
  currentBank: BankPayoutData;
  dirty: OnboardingDirtySections;
  remotePayload: Record<string, unknown>;
}): HydratedOnboardingResult {
  const partner = (params.remotePayload.partner ?? {}) as Record<string, unknown>;
  const vehicle = (params.remotePayload.vehicle ?? null) as Record<string, unknown> | null;
  const dl = (params.remotePayload.drivingLicence ?? null) as Record<string, unknown> | null;
  const bank = (params.remotePayload.bankAccount ?? null) as Record<string, unknown> | null;
  const docs = Array.isArray(params.remotePayload.documents)
    ? (params.remotePayload.documents as Array<Record<string, unknown>>)
    : [];

  const personalInfo: PersonalInfoData = params.dirty.personal
    ? params.currentPersonal
    : {
        fullName:
          typeof partner.fullName === 'string' && partner.fullName
            ? partner.fullName
            : params.currentPersonal.fullName,
        verifiedPhone:
          typeof partner.phone === 'string' && partner.phone
            ? partner.phone
            : params.currentPersonal.verifiedPhone,
        email:
          typeof partner.email === 'string'
            ? partner.email
            : params.currentPersonal.email,
        dob:
          typeof partner.dob === 'string' ? partner.dob : params.currentPersonal.dob,
        address:
          typeof partner.address === 'string'
            ? partner.address
            : params.currentPersonal.address,
        city:
          typeof partner.city === 'string'
            ? partner.city
            : params.currentPersonal.city,
        state:
          typeof partner.state === 'string'
            ? partner.state
            : params.currentPersonal.state,
        pincode:
          typeof partner.pincode === 'string'
            ? partner.pincode
            : params.currentPersonal.pincode,
      };

  const vehicleDetails: VehicleDetailsData =
    params.dirty.vehicle || !vehicle
      ? params.currentVehicle
      : {
          vehicleType: (typeof vehicle.vehicleType === 'string'
            ? vehicle.vehicleType
            : params.currentVehicle.vehicleType) as VehicleType,
          registrationNumber:
            typeof vehicle.registrationNumber === 'string'
              ? vehicle.registrationNumber
              : params.currentVehicle.registrationNumber,
          manufacturer:
            typeof vehicle.manufacturer === 'string'
              ? vehicle.manufacturer
              : params.currentVehicle.manufacturer,
          model:
            typeof vehicle.model === 'string'
              ? vehicle.model
              : params.currentVehicle.model,
          color:
            typeof vehicle.color === 'string'
              ? vehicle.color
              : params.currentVehicle.color,
        };

  const drivingLicence: DrivingLicenceData =
    params.dirty.licence || !dl
      ? params.currentLicence
      : {
          licenceNumber: params.currentLicence.licenceNumber,
          issuingState:
            typeof dl.issuingState === 'string'
              ? dl.issuingState
              : params.currentLicence.issuingState,
          expiryDate:
            typeof dl.expiryDate === 'string'
              ? dl.expiryDate
              : params.currentLicence.expiryDate,
        };

  const bankDetails: BankPayoutData =
    params.dirty.bank || !bank
      ? params.currentBank
      : {
          accountHolderName:
            typeof bank.accountHolderName === 'string'
              ? bank.accountHolderName
              : params.currentBank.accountHolderName,
          accountNumber: params.currentBank.accountNumber,
          confirmAccountNumber: params.currentBank.confirmAccountNumber,
          ifscCode:
            typeof bank.ifscCode === 'string'
              ? bank.ifscCode
              : params.currentBank.ifscCode,
          bankName:
            typeof bank.bankName === 'string'
              ? bank.bankName
              : params.currentBank.bankName,
        };

  const remoteDocuments: Partial<Record<DocumentSlotKey, RemoteDocumentStatusMeta>> = {};
  for (const d of docs) {
    if (typeof d.slotKey === 'string' && typeof d.status === 'string') {
      const slot = d.slotKey as DocumentSlotKey;
      remoteDocuments[slot] = {
        slotKey: slot,
        status: d.status,
        mimeType: typeof d.mimeType === 'string' ? d.mimeType : undefined,
        sizeBytes: typeof d.sizeBytes === 'number' ? d.sizeBytes : undefined,
        rejectionReason:
          typeof d.rejectionReason === 'string' ? d.rejectionReason : null,
      };
    }
  }

  const remoteRejectionReasons = Array.isArray(partner.rejectionReasons)
    ? partner.rejectionReasons.map(String)
    : [];

  return {
    personalInfo,
    vehicleDetails,
    drivingLicence,
    bankDetails,
    remoteDocuments,
    remoteRejectionReasons,
  };
}
