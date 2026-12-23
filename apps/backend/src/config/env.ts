import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CORS_ORIGINS: z.string().default('http://localhost:8081,http://localhost:8082,http://localhost:19006'),
  DATABASE_URL: z.string().optional().default(''),
  JWT_SECRET: z.string().optional().default(''),
  PARTNER_BANK_ENCRYPTION_KEY: z.string().optional().default(''),
  EXPO_PUSH_ACCESS_TOKEN: z.string().optional().default(''),
  SMS_PROVIDER: z.string().optional().default(''),
  SMS_PROVIDER_API_KEY: z.string().optional().default(''),
  PRIVATE_STORAGE_ENDPOINT: z.string().optional().default(''),
  PRIVATE_STORAGE_BUCKET: z.string().optional().default(''),
  PRIVATE_STORAGE_ACCESS_KEY: z.string().optional().default(''),
  PRIVATE_STORAGE_SECRET_KEY: z.string().optional().default(''),
});

export interface AppConfig {
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  corsOrigins: string[];
  databaseUrl: string;
  jwtSecret: string;
  partnerBankEncryptionKey: string;
  expoPushAccessToken: string;
  smsProvider: string;
  smsProviderApiKey: string;
  privateStorage: {
    endpoint: string;
    bucket: string;
    accessKey: string;
    secretKey: string;
  };
}

export function isValidAes256KeyMaterial(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) return true;
  if (/^[A-Za-z0-9+/=]+$/.test(trimmed) && Buffer.from(trimmed, 'base64').length === 32) {
    return true;
  }
  return Buffer.byteLength(trimmed, 'utf8') >= 32;
}

export function parseEnv(rawEnv: Record<string, string | undefined>): AppConfig {
  const parsed = EnvSchema.safeParse(rawEnv);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `${i.path.join('.') || 'env'}: ${i.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${issues}`);
  }

  const data = parsed.data;
  const corsOrigins = data.CORS_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (data.NODE_ENV === 'production') {
    if (!data.DATABASE_URL.trim()) {
      throw new Error('Invalid environment configuration: DATABASE_URL is required in production.');
    }
    if (corsOrigins.length === 0 || corsOrigins.includes('*')) {
      throw new Error(
        'Invalid environment configuration: CORS_ORIGINS must specify explicit non-wildcard origins in production.'
      );
    }
    if (data.JWT_SECRET.trim().length < 32) {
      throw new Error(
        'Invalid environment configuration: JWT_SECRET must be at least 32 characters in production.'
      );
    }
    if (!isValidAes256KeyMaterial(data.PARTNER_BANK_ENCRYPTION_KEY)) {
      throw new Error(
        'Invalid environment configuration: PARTNER_BANK_ENCRYPTION_KEY must provide 32 bytes (64 hex chars, 32-byte base64, or >= 32 characters) in production.'
      );
    }
  }

  if (
    data.PARTNER_BANK_ENCRYPTION_KEY.trim().length > 0 &&
    !isValidAes256KeyMaterial(data.PARTNER_BANK_ENCRYPTION_KEY)
  ) {
    throw new Error(
      'Invalid environment configuration: PARTNER_BANK_ENCRYPTION_KEY must provide at least 32 bytes of key material.'
    );
  }

  if (data.DATABASE_URL.trim() && !/^postgres(ql)?:\/\//i.test(data.DATABASE_URL.trim())) {
    throw new Error(
      'Invalid environment configuration: DATABASE_URL must start with postgres:// or postgresql://'
    );
  }

  return {
    nodeEnv: data.NODE_ENV,
    port: data.PORT,
    corsOrigins,
    databaseUrl: data.DATABASE_URL.trim(),
    jwtSecret: data.JWT_SECRET.trim(),
    partnerBankEncryptionKey: data.PARTNER_BANK_ENCRYPTION_KEY.trim(),
    expoPushAccessToken: data.EXPO_PUSH_ACCESS_TOKEN.trim(),
    smsProvider: data.SMS_PROVIDER.trim(),
    smsProviderApiKey: data.SMS_PROVIDER_API_KEY.trim(),
    privateStorage: {
      endpoint: data.PRIVATE_STORAGE_ENDPOINT.trim(),
      bucket: data.PRIVATE_STORAGE_BUCKET.trim(),
      accessKey: data.PRIVATE_STORAGE_ACCESS_KEY.trim(),
      secretKey: data.PRIVATE_STORAGE_SECRET_KEY.trim(),
    },
  };
}
