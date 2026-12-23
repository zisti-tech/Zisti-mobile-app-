import { getCustomerApiUrl } from '../utils/apiConfig';
import { customerApiRequest } from './apiClient';

export interface CloudReviewRecord {
  id: string;
  orderId?: string;
  restaurantId?: string;
  rating: number;
  comment?: string | null;
  createdAt?: string;
  user?: {
    id?: string;
    name?: string | null;
    profilePhoto?: string | null;
  } | null;
}

export interface CustomerReview {
  id: string;
  orderId?: string;
  rating: number;
  comment: string;
  customerName: string;
  createdAtLabel: string;
}

export type ReviewServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: string; message: string };

export function mapCloudReviewToLocal(raw: CloudReviewRecord): CustomerReview {
  const createdAtLabel = raw.createdAt
    ? new Date(raw.createdAt).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '';
  return {
    id: raw.id,
    orderId: raw.orderId,
    rating: Number(raw.rating) || 0,
    comment: typeof raw.comment === 'string' ? raw.comment.trim() : '',
    customerName: raw.user?.name?.trim() || 'Zisti Customer',
    createdAtLabel,
  };
}

export const reviewService = {
  async fetchRestaurantReviews(
    restaurantId: string,
  ): Promise<ReviewServiceResult<CustomerReview[]>> {
    if (!getCustomerApiUrl()) {
      return {
        ok: false,
        code: 'SERVICE_UNAVAILABLE',
        message: 'Reviews service is not configured yet.',
      };
    }

    const res = await customerApiRequest<
      | CloudReviewRecord[]
      | { reviews?: CloudReviewRecord[]; data?: CloudReviewRecord[] }
    >(`/restaurants/${encodeURIComponent(restaurantId)}/reviews`, {
      method: 'GET',
    });

    if (!res.ok) {
      return { ok: false, code: res.code, message: res.message };
    }

    const list = Array.isArray(res.data)
      ? res.data
      : Array.isArray(res.data?.reviews)
      ? res.data.reviews
      : Array.isArray(res.data?.data)
      ? res.data.data
      : [];

    return {
      ok: true,
      data: list.map(mapCloudReviewToLocal),
    };
  },

  async submitOrderReview(params: {
    orderId: string;
    rating: number;
    comment?: string;
  }): Promise<ReviewServiceResult<CustomerReview>> {
    if (!getCustomerApiUrl()) {
      return {
        ok: false,
        code: 'SERVICE_UNAVAILABLE',
        message: 'Review submission service is not configured yet.',
      };
    }

    const rating = Math.round(Number(params.rating));
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      return {
        ok: false,
        code: 'VALIDATION_ERROR',
        message: 'Please select a rating between 1 and 5 stars.',
      };
    }

    const trimmedComment = params.comment?.trim();
    const res = await customerApiRequest<
      CloudReviewRecord | { review?: CloudReviewRecord }
    >('/reviews', {
      method: 'POST',
      auth: true,
      body: {
        orderId: params.orderId,
        rating,
        ...(trimmedComment ? { comment: trimmedComment } : {}),
      },
    });

    if (!res.ok) {
      return { ok: false, code: res.code, message: res.message };
    }

    const raw =
      res.data &&
      typeof res.data === 'object' &&
      'review' in res.data &&
      res.data.review
        ? res.data.review
        : (res.data as CloudReviewRecord);

    if (!raw || !raw.id) {
      return {
        ok: true,
        data: {
          id: `submitted-${params.orderId}`,
          orderId: params.orderId,
          rating,
          comment: trimmedComment || '',
          customerName: 'You',
          createdAtLabel: 'Just now',
        },
      };
    }

    return {
      ok: true,
      data: mapCloudReviewToLocal(raw),
    };
  },
};
