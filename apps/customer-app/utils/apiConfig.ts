function isProductionRuntime(): boolean {
  const devFlag = (globalThis as { __DEV__?: boolean }).__DEV__;
  if (typeof devFlag === 'boolean') return !devFlag;
  return process.env.NODE_ENV === 'production';
}

export function sanitizeApiBaseUrl(raw?: string): string {
  const cleaned = (raw || '').trim().replace(/\/$/, '');
  if (!cleaned) return '';
  if (
    isProductionRuntime() &&
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(cleaned)
  ) {
    return '';
  }
  return cleaned;
}

export function getCustomerApiUrl(overrideValue?: string): string {
  return (
    sanitizeApiBaseUrl(overrideValue) ||
    sanitizeApiBaseUrl(process.env.EXPO_PUBLIC_API_URL)
  );
}
