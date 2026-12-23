import crypto from 'node:crypto';
import { AppError } from '../types/errors';

export function resolveAes256Key(keyMaterial: string): Buffer {
  const trimmed = (keyMaterial || '').trim();
  if (!trimmed) {
    throw new AppError(
      503,
      'ENCRYPTION_CONFIG_UNAVAILABLE',
      'PARTNER_BANK_ENCRYPTION_KEY is not configured.',
    );
  }

  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    return Buffer.from(trimmed, 'hex');
  }

  if (/^[A-Za-z0-9+/=]+$/.test(trimmed)) {
    const decoded = Buffer.from(trimmed, 'base64');
    if (decoded.length === 32) {
      return decoded;
    }
  }

  if (Buffer.byteLength(trimmed, 'utf8') >= 32) {
    return crypto.createHash('sha256').update(trimmed, 'utf8').digest();
  }

  throw new AppError(
    503,
    'ENCRYPTION_CONFIG_UNAVAILABLE',
    'PARTNER_BANK_ENCRYPTION_KEY must provide at least 32 bytes for AES-256 encryption.',
  );
}

export function encryptSensitiveText(plaintext: string, encryptionKey: string): string {
  const key = resolveAes256Key(encryptionKey);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptSensitiveText(ciphertext: string, encryptionKey: string): string {
  const parts = ciphertext.split(':');
  if (parts.length !== 3) {
    throw new AppError(500, 'DECRYPTION_FAILED', 'Invalid encrypted payload format.');
  }
  const [ivHex, tagHex, dataHex] = parts;
  const key = resolveAes256Key(encryptionKey);
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    key,
    Buffer.from(ivHex, 'hex'),
  );
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function maskBankAccountFromLast4(last4?: string | null): string | null {
  const clean = (last4 || '').replace(/\D/g, '');
  if (!clean) return null;
  return `•••••••• ${clean.slice(-4)}`;
}

export function maskPlaintextWithLast4(value: string): string {
  const trimmed = value.replace(/\s+/g, '');
  if (trimmed.length <= 4) return '••••';
  return `${'•'.repeat(Math.max(4, trimmed.length - 4))} ${trimmed.slice(-4)}`;
}
