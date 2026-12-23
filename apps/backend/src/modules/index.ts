// Domain module boundaries for the centralized Zisti backend:
// - customer
// - restaurant
// - partner
// - admin
export const ZISTI_DOMAIN_MODULES = ['customer', 'restaurant', 'partner', 'admin'] as const;
export type ZistiDomainModule = (typeof ZISTI_DOMAIN_MODULES)[number];
