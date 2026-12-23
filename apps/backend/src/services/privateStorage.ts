import crypto from 'node:crypto';
import type { AppConfig } from '../config/env';
import { AppError } from '../types/errors';

export const MAX_KYC_DOCUMENT_BYTES = 5 * 1024 * 1024;

export const ALLOWED_KYC_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

export interface StoredPrivateObject {
  objectKey: string;
  sizeBytes: number;
  mimeType: string;
}

export interface PrivateStorageService {
  readonly isConfigured: boolean;
  putPrivateDocument(params: {
    partnerId: string;
    slotKey: string;
    mimeType: string;
    buffer: Buffer;
  }): Promise<StoredPrivateObject>;
  createPrivateAccessReference(params: {
    objectKey: string;
  }): Promise<{ objectKey: string; accessMode: 'PRIVATE_SIGNED_PENDING' }>;
}

function extensionForMime(mime: string): string {
  switch (mime) {
    case 'image/jpeg':
    case 'image/jpg':
      return 'jpg';
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'application/pdf':
      return 'pdf';
    default:
      return 'bin';
  }
}

export function buildSafePrivateObjectKey(
  partnerId: string,
  slotKey: string,
  mimeType: string,
): string {
  const safePartner = partnerId.replace(/[^a-zA-Z0-9_-]/g, '');
  const safeSlot = slotKey.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safePartner || !safeSlot) {
    throw new AppError(400, 'INVALID_OBJECT_PATH', 'Invalid storage key parameters.');
  }
  return `partners/${safePartner}/kyc/${safeSlot}/${crypto.randomUUID()}.${extensionForMime(mimeType)}`;
}

/**
 * Private KYC document storage boundary.
 * Fails closed when PRIVATE_STORAGE_* credentials are absent so uploads are never faked.
 */
export function createPrivateStorageService(
  config: Pick<AppConfig, 'privateStorage'>,
): PrivateStorageService {
  const { endpoint, bucket, accessKey, secretKey } = config.privateStorage;
  const isConfigured = Boolean(
    endpoint.trim() && bucket.trim() && accessKey.trim() && secretKey.trim(),
  );

  return {
    isConfigured,
    async putPrivateDocument({ partnerId, slotKey, mimeType, buffer }) {
      if (!ALLOWED_KYC_MIME_TYPES.has(mimeType)) {
        throw new AppError(
          400,
          'INVALID_FILE_TYPE',
          'Only JPEG, PNG, WEBP, or PDF files are allowed.',
        );
      }
      if (buffer.length === 0 || buffer.length > MAX_KYC_DOCUMENT_BYTES) {
        throw new AppError(
          413,
          'FILE_TOO_LARGE',
          'Document size must be between 1 byte and 5 MB.',
        );
      }
      if (!isConfigured) {
        throw new AppError(
          503,
          'STORAGE_UNAVAILABLE',
          'Private document storage is not configured yet.',
        );
      }

      const objectKey = buildSafePrivateObjectKey(partnerId, slotKey, mimeType);
      // S3-compatible / private bucket PUT integration will be wired here once
      // approved PRIVATE_STORAGE_* credentials are provisioned.
      throw new AppError(
        503,
        'STORAGE_UNAVAILABLE',
        `Private storage transport for "${objectKey}" is not enabled yet.`,
      );
    },

    async createPrivateAccessReference({ objectKey }) {
      if (!isConfigured) {
        throw new AppError(
          503,
          'STORAGE_UNAVAILABLE',
          'Private document storage is not configured yet.',
        );
      }
      return {
        objectKey,
        accessMode: 'PRIVATE_SIGNED_PENDING',
      };
    },
  };
}
