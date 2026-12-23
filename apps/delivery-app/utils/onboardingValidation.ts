import { isValidEmail } from './partnerAuthValidation';

export type VehicleType = 'MOTORCYCLE' | 'SCOOTER' | 'BICYCLE' | 'OTHER';

export type DocumentSlotKey =
  | 'dlFront'
  | 'dlBack'
  | 'vehicleRc'
  | 'vehicleInsurance'
  | 'vehiclePermit'
  | 'profilePhoto';

export interface SelectedDocumentFile {
  uri: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  kind: 'IMAGE' | 'PDF';
}

export interface PersonalInfoData {
  fullName: string;
  verifiedPhone: string;
  email: string;
  dob: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
}

export interface VehicleDetailsData {
  vehicleType: VehicleType;
  registrationNumber: string;
  manufacturer: string;
  model: string;
  color: string;
}

export interface DrivingLicenceData {
  licenceNumber: string;
  issuingState: string;
  expiryDate: string;
}

export interface BankPayoutData {
  accountHolderName: string;
  accountNumber: string;
  confirmAccountNumber: string;
  ifscCode: string;
  bankName: string;
}

export type OnboardingDocumentsMap = Partial<Record<DocumentSlotKey, SelectedDocumentFile>>;

export const MAX_ONBOARDING_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
]);

const ALLOWED_PDF_MIME_TYPES = new Set(['application/pdf']);

export function isValidIndianPincode(pincode: string): boolean {
  return /^[1-9]\d{5}$/.test(pincode.trim());
}

export function isValidIfscCode(ifsc: string): boolean {
  return /^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc.trim().toUpperCase());
}

export function maskAccountNumber(accountNumber: string): string {
  const digits = accountNumber.replace(/\s+/g, '');
  if (!digits) return 'Not provided';
  if (digits.length <= 4) return '••••';
  return `${'•'.repeat(Math.max(4, digits.length - 4))} ${digits.slice(-4)}`;
}

export function validateDocumentFile(
  file: Pick<SelectedDocumentFile, 'name' | 'mimeType' | 'sizeBytes' | 'kind'>,
  options: { allowPdf: boolean; maxSizeBytes?: number }
): { valid: boolean; error?: string } {
  const maxBytes = options.maxSizeBytes ?? MAX_ONBOARDING_FILE_SIZE_BYTES;
  const mime = (file.mimeType || '').toLowerCase().trim();
  const isImage = ALLOWED_IMAGE_MIME_TYPES.has(mime) || file.kind === 'IMAGE';
  const isPdf = ALLOWED_PDF_MIME_TYPES.has(mime) || file.kind === 'PDF';

  if (!isImage && !(options.allowPdf && isPdf)) {
    return {
      valid: false,
      error: options.allowPdf
        ? 'Unsupported file type. Select a JPG, PNG, WEBP image or PDF.'
        : 'Unsupported file type. Please select a JPG, PNG, or WEBP image.',
    };
  }

  if (file.sizeBytes > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    return {
      valid: false,
      error: `File size exceeds ${maxMb} MB limit. Please select a smaller file.`,
    };
  }

  return { valid: true };
}

export function validatePersonalInfo(data: PersonalInfoData): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  if (!data.fullName.trim() || data.fullName.trim().length < 2) {
    errors.push('Enter your full name.');
  }
  if (!data.verifiedPhone.trim()) {
    errors.push('Verified mobile number is required.');
  }
  if (!isValidEmail(data.email)) {
    errors.push('Enter a valid email address.');
  }
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(data.dob.trim())) {
    errors.push('Enter date of birth in DD/MM/YYYY format.');
  }
  if (!data.address.trim() || data.address.trim().length < 5) {
    errors.push('Enter your residential address.');
  }
  if (!data.city.trim() || data.city.trim().length < 2) {
    errors.push('Enter your city.');
  }
  if (!data.state.trim() || data.state.trim().length < 2) {
    errors.push('Enter your state.');
  }
  if (!isValidIndianPincode(data.pincode)) {
    errors.push('Enter a valid 6-digit Indian PIN code.');
  }
  return { valid: errors.length === 0, errors };
}

export function requiresMotorizedRegistration(vehicleType: VehicleType): boolean {
  return vehicleType !== 'BICYCLE';
}

export function validateVehicleDetails(data: VehicleDetailsData): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  if (requiresMotorizedRegistration(data.vehicleType)) {
    if (!data.registrationNumber.trim() || data.registrationNumber.trim().length < 5) {
      errors.push('Enter a valid vehicle registration number.');
    }
  }
  if (!data.manufacturer.trim()) {
    errors.push('Enter vehicle manufacturer.');
  }
  if (!data.model.trim()) {
    errors.push('Enter vehicle model.');
  }
  if (!data.color.trim()) {
    errors.push('Enter vehicle colour.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateDrivingLicence(
  data: DrivingLicenceData,
  docs: OnboardingDocumentsMap
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!data.licenceNumber.trim() || data.licenceNumber.trim().length < 6) {
    errors.push('Enter a valid driving licence number.');
  }
  if (!data.issuingState.trim() || data.issuingState.trim().length < 2) {
    errors.push('Enter the issuing state.');
  }
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(data.expiryDate.trim())) {
    errors.push('Enter expiry date in DD/MM/YYYY format.');
  }
  if (!docs.dlFront) {
    errors.push('Select the front image of your driving licence.');
  }
  if (!docs.dlBack) {
    errors.push('Select the back image of your driving licence.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateVehicleDocuments(
  vehicleType: VehicleType,
  docs: OnboardingDocumentsMap
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (requiresMotorizedRegistration(vehicleType)) {
    if (!docs.vehicleRc) {
      errors.push('Select your Registration Certificate (RC).');
    }
    if (!docs.vehicleInsurance) {
      errors.push('Select your vehicle insurance document.');
    }
  }
  return { valid: errors.length === 0, errors };
}

export function validateProfilePhoto(docs: OnboardingDocumentsMap): {
  valid: boolean;
  errors: string[];
} {
  if (!docs.profilePhoto || docs.profilePhoto.kind !== 'IMAGE') {
    return { valid: false, errors: ['Select a clear profile photograph.'] };
  }
  return { valid: true, errors: [] };
}

export function validateBankDetails(data: BankPayoutData): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  const acct = data.accountNumber.replace(/\s+/g, '');
  const confirm = data.confirmAccountNumber.replace(/\s+/g, '');

  if (!data.accountHolderName.trim() || data.accountHolderName.trim().length < 2) {
    errors.push('Enter account holder name.');
  }
  if (!/^\d{9,18}$/.test(acct)) {
    errors.push('Enter a valid 9 to 18 digit bank account number.');
  }
  if (acct !== confirm) {
    errors.push('Account number and confirmation do not match.');
  }
  if (!isValidIfscCode(data.ifscCode)) {
    errors.push('Enter a valid 11-character IFSC code (e.g. SBIN0001234).');
  }
  return { valid: errors.length === 0, errors };
}
