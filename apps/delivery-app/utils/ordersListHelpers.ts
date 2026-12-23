export type OrderFilterTab = 'ACTIVE' | 'COMPLETED' | 'CANCELLED';

export interface OrderIdLike {
  orderId: string;
}

export interface HistoryOrderLike extends OrderIdLike {
  status: 'COMPLETED' | 'CANCELLED';
}

export interface PartitionedDeliveryOrders<
  TActive extends OrderIdLike,
  THistory extends HistoryOrderLike,
> {
  active: TActive | null;
  completed: THistory[];
  cancelled: THistory[];
  duplicateFilteredCount: number;
}

/**
 * Normalizes order identifiers so `#Z123456` and `Z123456` resolve to the same canonical ID.
 */
export function normalizeOrderId(orderId: string): string {
  return String(orderId || '')
    .trim()
    .replace(/^#+/, '')
    .trim()
    .toUpperCase();
}

/**
 * Partitions active and historical delivery records without duplicate order IDs.
 * Any history entry matching the currently active order ID or appearing multiple times is excluded.
 */
export function partitionDeliveryOrders<
  TActive extends OrderIdLike,
  THistory extends HistoryOrderLike,
>(
  activeDelivery: TActive | null,
  history: readonly THistory[],
): PartitionedDeliveryOrders<TActive, THistory> {
  const seenIds = new Set<string>();
  let duplicateFilteredCount = 0;

  if (activeDelivery) {
    const normalizedActive = normalizeOrderId(activeDelivery.orderId);
    if (normalizedActive) {
      seenIds.add(normalizedActive);
    }
  }

  const completed: THistory[] = [];
  const cancelled: THistory[] = [];

  for (const item of history) {
    const normalized = normalizeOrderId(item.orderId);
    if (normalized && seenIds.has(normalized)) {
      duplicateFilteredCount += 1;
      continue;
    }
    if (normalized) {
      seenIds.add(normalized);
    }

    if (item.status === 'CANCELLED') {
      cancelled.push(item);
    } else {
      completed.push(item);
    }
  }

  return {
    active: activeDelivery,
    completed,
    cancelled,
    duplicateFilteredCount,
  };
}
