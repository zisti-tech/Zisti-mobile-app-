export function getCustomerInitials(name?: string | null): string {
  const trimmed = (name || '').trim();
  if (!trimmed) return 'Z';
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function getSavedAddressBadge(count: number): string | undefined {
  if (count <= 0) return 'Add';
  return count === 1 ? '1 Saved' : `${count} Saved`;
}

export function resolveLegalDocumentUrl(kind: 'privacy' | 'terms'): string | null {
  const raw =
    kind === 'privacy'
      ? process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL
      : process.env.EXPO_PUBLIC_TERMS_URL;
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  if (!/^https?:\/\//i.test(trimmed)) return null;
  return trimmed;
}
