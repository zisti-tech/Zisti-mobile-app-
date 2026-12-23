import type { Pool } from 'pg';
import type { PartnerAccountStatus } from '../utils/partnerCrypto';

export type VehicleType = 'MOTORCYCLE' | 'SCOOTER' | 'BICYCLE' | 'OTHER';
export type DocumentSlotKey =
  | 'dlFront'
  | 'dlBack'
  | 'vehicleRc'
  | 'vehicleInsurance'
  | 'vehiclePermit'
  | 'profilePhoto';

export type DocumentStatus =
  | 'NOT_UPLOADED'
  | 'UPLOADED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'EXPIRED';

export interface PartnerOnboardingProfileRecord {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  dob: string | null;
  residentialAddress: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  accountStatus: PartnerAccountStatus;
  bankName: string | null;
  bankAccountHolderName: string | null;
  bankAccountEncrypted: string | null;
  bankAccountLast4: string | null;
  bankIfsc: string | null;
  bankVerificationStatus: 'UNCONFIGURED' | 'PENDING' | 'VERIFIED' | 'REJECTED';
  dlNumberEncrypted: string | null;
  dlNumberMasked: string | null;
  dlIssuingState: string | null;
  dlExpiryDate: string | null;
  rejectionReasons: string[];
  reviewedByAdminId: string | null;
  reviewedAt: Date | null;
  updatedAt: Date;
}

export interface PartnerVehicleRecord {
  id: string;
  partnerId: string;
  vehicleType: VehicleType;
  registrationNumber: string | null;
  manufacturer: string | null;
  model: string | null;
  color: string | null;
  verificationStatus: DocumentStatus;
}

export interface PartnerDocumentRecord {
  id: string;
  partnerId: string;
  slotKey: DocumentSlotKey;
  storageObjectKey: string;
  mimeType: string;
  sizeBytes: number;
  status: DocumentStatus;
  expiryDate: string | null;
  rejectionReason: string | null;
  reviewedByAdminId: string | null;
  reviewedAt: Date | null;
  updatedAt: Date;
}

export interface PartnerOnboardingRepository {
  getPartnerProfile(partnerId: string): Promise<PartnerOnboardingProfileRecord | null>;
  savePersonalInfo(
    partnerId: string,
    data: {
      fullName: string;
      email?: string;
      dob: string;
      address: string;
      city: string;
      state: string;
      pincode: string;
    },
  ): Promise<void>;
  saveVehicleDetails(
    partnerId: string,
    data: {
      vehicleType: VehicleType;
      registrationNumber?: string;
      manufacturer: string;
      model: string;
      color: string;
    },
  ): Promise<PartnerVehicleRecord>;
  getVehicleDetails(partnerId: string): Promise<PartnerVehicleRecord | null>;
  saveDrivingLicence(
    partnerId: string,
    data: {
      dlNumberEncrypted: string;
      dlNumberMasked: string;
      issuingState: string;
      expiryDate: string;
    },
  ): Promise<void>;
  saveBankDetails(
    partnerId: string,
    data: {
      accountHolderName: string;
      bankName: string;
      bankAccountEncrypted: string;
      bankAccountLast4: string;
      ifscCode: string;
    },
  ): Promise<void>;
  upsertDocument(params: {
    partnerId: string;
    slotKey: DocumentSlotKey;
    storageObjectKey: string;
    mimeType: string;
    sizeBytes: number;
    status: DocumentStatus;
  }): Promise<PartnerDocumentRecord>;
  listDocuments(partnerId: string): Promise<PartnerDocumentRecord[]>;
  getDocumentBySlot(
    partnerId: string,
    slotKey: DocumentSlotKey,
  ): Promise<PartnerDocumentRecord | null>;
  updateApplicationStatus(params: {
    partnerId: string;
    accountStatus: PartnerAccountStatus;
    rejectionReasons?: string[];
    reviewedByAdminId?: string | null;
    reviewedAt?: Date | null;
  }): Promise<PartnerOnboardingProfileRecord | null>;
  markDocumentsStatus(
    partnerId: string,
    slots: DocumentSlotKey[],
    status: DocumentStatus,
    adminId?: string | null,
    rejectionReason?: string | null,
  ): Promise<void>;
  listPendingApplications(): Promise<PartnerOnboardingProfileRecord[]>;
}

export class PgPartnerOnboardingRepository implements PartnerOnboardingRepository {
  constructor(private readonly pool: Pool) {}

  async getPartnerProfile(partnerId: string): Promise<PartnerOnboardingProfileRecord | null> {
    const res = await this.pool.query(
      `SELECT id, full_name, phone, email, dob, residential_address, city, state, pincode,
              account_status, bank_name, bank_account_holder_name, bank_account_encrypted,
              bank_account_last4, bank_ifsc, bank_verification_status,
              dl_number_encrypted, dl_number_masked, dl_issuing_state, dl_expiry_date,
              rejection_reasons, reviewed_by_admin_id, reviewed_at, updated_at
       FROM partners WHERE id = $1 LIMIT 1`,
      [partnerId],
    );
    return res.rows[0] ? mapProfileRow(res.rows[0]) : null;
  }

  async savePersonalInfo(
    partnerId: string,
    data: {
      fullName: string;
      email?: string;
      dob: string;
      address: string;
      city: string;
      state: string;
      pincode: string;
    },
  ): Promise<void> {
    await this.pool.query(
      `UPDATE partners
       SET full_name = $2,
           email = COALESCE($3, email),
           dob = $4,
           residential_address = $5,
           city = $6,
           state = $7,
           pincode = $8,
           account_status = CASE WHEN account_status = 'REGISTERED' THEN 'DOCUMENTS_PENDING' ELSE account_status END,
           updated_at = NOW()
       WHERE id = $1`,
      [
        partnerId,
        data.fullName,
        data.email ?? null,
        data.dob,
        data.address,
        data.city,
        data.state,
        data.pincode,
      ],
    );
  }

  async saveVehicleDetails(
    partnerId: string,
    data: {
      vehicleType: VehicleType;
      registrationNumber?: string;
      manufacturer: string;
      model: string;
      color: string;
    },
  ): Promise<PartnerVehicleRecord> {
    const res = await this.pool.query(
      `INSERT INTO partner_vehicles (partner_id, vehicle_type, registration_number, manufacturer, model, color, verification_status, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, 'UPLOADED', NOW())
       ON CONFLICT (partner_id) DO UPDATE SET
         vehicle_type = EXCLUDED.vehicle_type,
         registration_number = EXCLUDED.registration_number,
         manufacturer = EXCLUDED.manufacturer,
         model = EXCLUDED.model,
         color = EXCLUDED.color,
         updated_at = NOW()
       RETURNING id, partner_id, vehicle_type, registration_number, manufacturer, model, color, verification_status`,
      [
        partnerId,
        data.vehicleType,
        data.registrationNumber ?? null,
        data.manufacturer,
        data.model,
        data.color,
      ],
    );
    return mapVehicleRow(res.rows[0]);
  }

  async getVehicleDetails(partnerId: string): Promise<PartnerVehicleRecord | null> {
    const res = await this.pool.query(
      `SELECT id, partner_id, vehicle_type, registration_number, manufacturer, model, color, verification_status
       FROM partner_vehicles WHERE partner_id = $1 LIMIT 1`,
      [partnerId],
    );
    return res.rows[0] ? mapVehicleRow(res.rows[0]) : null;
  }

  async saveDrivingLicence(
    partnerId: string,
    data: {
      dlNumberEncrypted: string;
      dlNumberMasked: string;
      issuingState: string;
      expiryDate: string;
    },
  ): Promise<void> {
    await this.pool.query(
      `UPDATE partners
       SET dl_number_encrypted = $2,
           dl_number_masked = $3,
           dl_issuing_state = $4,
           dl_expiry_date = $5,
           updated_at = NOW()
       WHERE id = $1`,
      [
        partnerId,
        data.dlNumberEncrypted,
        data.dlNumberMasked,
        data.issuingState,
        data.expiryDate,
      ],
    );
  }

  async saveBankDetails(
    partnerId: string,
    data: {
      accountHolderName: string;
      bankName: string;
      bankAccountEncrypted: string;
      bankAccountLast4: string;
      ifscCode: string;
    },
  ): Promise<void> {
    await this.pool.query(
      `UPDATE partners
       SET bank_account_holder_name = $2,
           bank_name = $3,
           bank_account_encrypted = $4,
           bank_account_last4 = $5,
           bank_ifsc = $6,
           bank_verification_status = 'PENDING',
           updated_at = NOW()
       WHERE id = $1`,
      [
        partnerId,
        data.accountHolderName,
        data.bankName,
        data.bankAccountEncrypted,
        data.bankAccountLast4,
        data.ifscCode,
      ],
    );
  }

  async upsertDocument(params: {
    partnerId: string;
    slotKey: DocumentSlotKey;
    storageObjectKey: string;
    mimeType: string;
    sizeBytes: number;
    status: DocumentStatus;
  }): Promise<PartnerDocumentRecord> {
    const res = await this.pool.query(
      `INSERT INTO partner_documents (partner_id, slot_key, storage_object_key, mime_type, size_bytes, status, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW())
       ON CONFLICT (partner_id, slot_key) DO UPDATE SET
         storage_object_key = EXCLUDED.storage_object_key,
         mime_type = EXCLUDED.mime_type,
         size_bytes = EXCLUDED.size_bytes,
         status = EXCLUDED.status,
         rejection_reason = NULL,
         updated_at = NOW()
       RETURNING id, partner_id, slot_key, storage_object_key, mime_type, size_bytes, status, expiry_date, rejection_reason, reviewed_by_admin_id, reviewed_at, updated_at`,
      [
        params.partnerId,
        params.slotKey,
        params.storageObjectKey,
        params.mimeType,
        params.sizeBytes,
        params.status,
      ],
    );
    return mapDocRow(res.rows[0]);
  }

  async listDocuments(partnerId: string): Promise<PartnerDocumentRecord[]> {
    const res = await this.pool.query(
      `SELECT id, partner_id, slot_key, storage_object_key, mime_type, size_bytes, status, expiry_date, rejection_reason, reviewed_by_admin_id, reviewed_at, updated_at
       FROM partner_documents WHERE partner_id = $1`,
      [partnerId],
    );
    return res.rows.map(mapDocRow);
  }

  async getDocumentBySlot(
    partnerId: string,
    slotKey: DocumentSlotKey,
  ): Promise<PartnerDocumentRecord | null> {
    const res = await this.pool.query(
      `SELECT id, partner_id, slot_key, storage_object_key, mime_type, size_bytes, status, expiry_date, rejection_reason, reviewed_by_admin_id, reviewed_at, updated_at
       FROM partner_documents WHERE partner_id = $1 AND slot_key = $2 LIMIT 1`,
      [partnerId, slotKey],
    );
    return res.rows[0] ? mapDocRow(res.rows[0]) : null;
  }

  async updateApplicationStatus(params: {
    partnerId: string;
    accountStatus: PartnerAccountStatus;
    rejectionReasons?: string[];
    reviewedByAdminId?: string | null;
    reviewedAt?: Date | null;
  }): Promise<PartnerOnboardingProfileRecord | null> {
    const res = await this.pool.query(
      `UPDATE partners
       SET account_status = $2,
           rejection_reasons = $3::jsonb,
           reviewed_by_admin_id = COALESCE($4, reviewed_by_admin_id),
           reviewed_at = COALESCE($5, reviewed_at),
           updated_at = NOW()
       WHERE id = $1
       RETURNING id, full_name, phone, email, dob, residential_address, city, state, pincode,
                 account_status, bank_name, bank_account_holder_name, bank_account_encrypted,
                 bank_account_last4, bank_ifsc, bank_verification_status,
                 dl_number_encrypted, dl_number_masked, dl_issuing_state, dl_expiry_date,
                 rejection_reasons, reviewed_by_admin_id, reviewed_at, updated_at`,
      [
        params.partnerId,
        params.accountStatus,
        JSON.stringify(params.rejectionReasons ?? []),
        params.reviewedByAdminId ?? null,
        params.reviewedAt ?? null,
      ],
    );
    return res.rows[0] ? mapProfileRow(res.rows[0]) : null;
  }

  async markDocumentsStatus(
    partnerId: string,
    slots: DocumentSlotKey[],
    status: DocumentStatus,
    adminId?: string | null,
    rejectionReason?: string | null,
  ): Promise<void> {
    if (slots.length === 0) return;
    await this.pool.query(
      `UPDATE partner_documents
       SET status = $3,
           reviewed_by_admin_id = COALESCE($4, reviewed_by_admin_id),
           reviewed_at = CASE WHEN $4 IS NOT NULL THEN NOW() ELSE reviewed_at END,
           rejection_reason = $5,
           updated_at = NOW()
       WHERE partner_id = $1 AND slot_key = ANY($2::text[])`,
      [partnerId, slots, status, adminId ?? null, rejectionReason ?? null],
    );
  }

  async listPendingApplications(): Promise<PartnerOnboardingProfileRecord[]> {
    const res = await this.pool.query(
      `SELECT id, full_name, phone, email, dob, residential_address, city, state, pincode,
              account_status, bank_name, bank_account_holder_name, bank_account_encrypted,
              bank_account_last4, bank_ifsc, bank_verification_status,
              dl_number_encrypted, dl_number_masked, dl_issuing_state, dl_expiry_date,
              rejection_reasons, reviewed_by_admin_id, reviewed_at, updated_at
       FROM partners
       WHERE account_status = 'UNDER_REVIEW'
       ORDER BY updated_at ASC`,
    );
    return res.rows.map(mapProfileRow);
  }
}

function mapProfileRow(row: Record<string, unknown>): PartnerOnboardingProfileRecord {
  const reasons = Array.isArray(row.rejection_reasons)
    ? row.rejection_reasons.map(String)
    : [];
  return {
    id: String(row.id),
    fullName: String(row.full_name),
    phone: String(row.phone),
    email: row.email ? String(row.email) : null,
    dob: row.dob ? String(row.dob) : null,
    residentialAddress: row.residential_address ? String(row.residential_address) : null,
    city: row.city ? String(row.city) : null,
    state: row.state ? String(row.state) : null,
    pincode: row.pincode ? String(row.pincode) : null,
    accountStatus: String(row.account_status) as PartnerAccountStatus,
    bankName: row.bank_name ? String(row.bank_name) : null,
    bankAccountHolderName: row.bank_account_holder_name
      ? String(row.bank_account_holder_name)
      : null,
    bankAccountEncrypted: row.bank_account_encrypted
      ? String(row.bank_account_encrypted)
      : null,
    bankAccountLast4: row.bank_account_last4 ? String(row.bank_account_last4) : null,
    bankIfsc: row.bank_ifsc ? String(row.bank_ifsc) : null,
    bankVerificationStatus: String(
      row.bank_verification_status || 'UNCONFIGURED',
    ) as PartnerOnboardingProfileRecord['bankVerificationStatus'],
    dlNumberEncrypted: row.dl_number_encrypted ? String(row.dl_number_encrypted) : null,
    dlNumberMasked: row.dl_number_masked ? String(row.dl_number_masked) : null,
    dlIssuingState: row.dl_issuing_state ? String(row.dl_issuing_state) : null,
    dlExpiryDate: row.dl_expiry_date ? String(row.dl_expiry_date) : null,
    rejectionReasons: reasons,
    reviewedByAdminId: row.reviewed_by_admin_id ? String(row.reviewed_by_admin_id) : null,
    reviewedAt: row.reviewed_at ? new Date(String(row.reviewed_at)) : null,
    updatedAt: new Date(String(row.updated_at)),
  };
}

function mapVehicleRow(row: Record<string, unknown>): PartnerVehicleRecord {
  return {
    id: String(row.id),
    partnerId: String(row.partner_id),
    vehicleType: String(row.vehicle_type) as VehicleType,
    registrationNumber: row.registration_number ? String(row.registration_number) : null,
    manufacturer: row.manufacturer ? String(row.manufacturer) : null,
    model: row.model ? String(row.model) : null,
    color: row.color ? String(row.color) : null,
    verificationStatus: String(row.verification_status) as DocumentStatus,
  };
}

function mapDocRow(row: Record<string, unknown>): PartnerDocumentRecord {
  return {
    id: String(row.id),
    partnerId: String(row.partner_id),
    slotKey: String(row.slot_key) as DocumentSlotKey,
    storageObjectKey: String(row.storage_object_key),
    mimeType: String(row.mime_type),
    sizeBytes: Number(row.size_bytes),
    status: String(row.status) as DocumentStatus,
    expiryDate: row.expiry_date ? String(row.expiry_date) : null,
    rejectionReason: row.rejection_reason ? String(row.rejection_reason) : null,
    reviewedByAdminId: row.reviewed_by_admin_id ? String(row.reviewed_by_admin_id) : null,
    reviewedAt: row.reviewed_at ? new Date(String(row.reviewed_at)) : null,
    updatedAt: new Date(String(row.updated_at)),
  };
}
