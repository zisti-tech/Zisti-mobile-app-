import { RestaurantReviewRecord } from '@zisti/shared';

export type ReviewFilter = 'ALL' | 'UNREPLIED' | 'REPLIED';

export interface RatingDistributionRow {
  star: number;
  count: number;
  percent: number;
}

export function computeRatingDistribution(
  reviews: RestaurantReviewRecord[],
): RatingDistributionRow[] {
  const total = reviews.length;
  return [5, 4, 3, 2, 1].map((star) => {
    const count = reviews.filter((r) => Math.round(r.rating) === star).length;
    const percent = total > 0 ? Math.round((count / total) * 100) : 0;
    return { star, count, percent };
  });
}

export function filterReviews(
  reviews: RestaurantReviewRecord[],
  params: { filter: ReviewFilter; search: string },
): RestaurantReviewRecord[] {
  const q = params.search.trim().toLowerCase();
  return reviews.filter((rev) => {
    const hasReply = Boolean(rev.reply && rev.reply.trim().length > 0);
    if (params.filter === 'REPLIED' && !hasReply) return false;
    if (params.filter === 'UNREPLIED' && hasReply) return false;
    if (!q) return true;
    return (
      rev.customerName.toLowerCase().includes(q) ||
      rev.comment.toLowerCase().includes(q) ||
      rev.orderId.toLowerCase().includes(q) ||
      rev.orderedItems.some((item) => item.toLowerCase().includes(q))
    );
  });
}

export interface ProfileValidationResult {
  valid: boolean;
  errors: {
    name?: string;
    ownerName?: string;
    phone?: string;
    email?: string;
    area?: string;
    city?: string;
  };
}

export function validateProfileEdit(input: {
  name: string;
  ownerName: string;
  phone: string;
  email: string;
  area: string;
  city: string;
}): ProfileValidationResult {
  const errors: ProfileValidationResult['errors'] = {};

  if (!input.name.trim()) {
    errors.name = 'Restaurant name is required.';
  }
  if (!input.ownerName.trim()) {
    errors.ownerName = 'Owner name is required.';
  }
  const digits = input.phone.replace(/\D/g, '');
  if (digits.length < 10) {
    errors.phone = 'Enter a valid 10-digit phone number.';
  }
  if (
    input.email.trim() &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())
  ) {
    errors.email = 'Enter a valid email address.';
  }
  if (!input.area.trim()) {
    errors.area = 'Area / locality is required.';
  }
  if (!input.city.trim()) {
    errors.city = 'City is required.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
