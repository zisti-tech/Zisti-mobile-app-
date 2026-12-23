import type { AppConfig } from '../config/env';

export interface SmsSendResult {
  ok: true;
  providerMessageId?: string;
}

export interface SmsSendFailure {
  ok: false;
  code: 'SERVICE_UNAVAILABLE';
  message: string;
}

export interface SmsProvider {
  readonly providerName: string;
  sendOtp(params: {
    phone: string;
    message: string;
  }): Promise<SmsSendResult | SmsSendFailure>;
}

/**
 * Creates the configured SMS provider adapter.
 * Fails safely when SMS_PROVIDER or SMS_PROVIDER_API_KEY is missing so OTPs are never
 * logged or silently simulated.
 */
export function createSmsProvider(config: Pick<AppConfig, 'smsProvider' | 'smsProviderApiKey'>): SmsProvider {
  const provider = config.smsProvider.trim().toLowerCase();
  const apiKey = config.smsProviderApiKey.trim();

  if (!provider || !apiKey) {
    return {
      providerName: provider || 'unconfigured',
      async sendOtp() {
        return {
          ok: false,
          code: 'SERVICE_UNAVAILABLE',
          message: 'SMS delivery service is not configured yet.',
        };
      },
    };
  }

  return {
    providerName: provider,
    async sendOtp() {
      // External SMS gateway integration (e.g. MSG91/Twilio) will be wired here
      // once provider credentials and template IDs are approved.
      return {
        ok: false,
        code: 'SERVICE_UNAVAILABLE',
        message: `SMS provider "${provider}" transport is not enabled yet.`,
      };
    },
  };
}
