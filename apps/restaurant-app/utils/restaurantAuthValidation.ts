export type RestaurantAuthErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'DUPLICATE_ACCOUNT'
  | 'EMAIL_UNVERIFIED'
  | 'COOLDOWN_ACTIVE'
  | 'TOKEN_EXPIRED'
  | 'SERVICE_UNAVAILABLE'
  | 'NETWORK_ERROR';

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function normalizeIndianPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  const ten = digits.length === 12 && digits.startsWith('91')
    ? digits.slice(2)
    : digits.length === 11 && digits.startsWith('0')
    ? digits.slice(1)
    : digits;
  if (!/^[6-9]\d{9}$/.test(ten)) return null;
  return `+91${ten}`;
}

export function validatePasswordStrength(password: string): string | null {
  if (password.length < 8) {
    return 'Password must be at least 8 characters.';
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return 'Password must include at least one letter and one number.';
  }
  return null;
}

export function validateLoginInput(input: {
  identifier: string;
  password: string;
}): { valid: boolean; errors: { identifier?: string; password?: string } } {
  const errors: { identifier?: string; password?: string } = {};
  const id = input.identifier.trim();
  if (!id || (!isValidEmail(id) && !normalizeIndianPhone(id))) {
    errors.identifier = 'Enter a valid email address or 10-digit mobile number.';
  }
  if (!input.password) {
    errors.password = 'Password is required.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateSignUpInput(input: {
  ownerName: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
  acceptedTerms: boolean;
}): {
  valid: boolean;
  errors: {
    ownerName?: string;
    email?: string;
    phone?: string;
    password?: string;
    confirmPassword?: string;
    acceptedTerms?: string;
  };
} {
  const errors: Record<string, string> = {};
  if (!input.ownerName.trim() || input.ownerName.trim().length < 2) {
    errors.ownerName = 'Owner full name is required.';
  }
  if (!isValidEmail(input.email)) {
    errors.email = 'Enter a valid email address.';
  }
  if (!normalizeIndianPhone(input.phone)) {
    errors.phone = 'Enter a valid 10-digit Indian mobile number.';
  }
  const pwErr = validatePasswordStrength(input.password);
  if (pwErr) {
    errors.password = pwErr;
  }
  if (input.confirmPassword !== input.password) {
    errors.confirmPassword = 'Passwords do not match.';
  }
  if (!input.acceptedTerms) {
    errors.acceptedTerms = 'Please accept the Terms and Privacy Policy.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validatePasswordResetInput(input: {
  token: string;
  password: string;
  confirmPassword: string;
}): {
  valid: boolean;
  errors: { token?: string; password?: string; confirmPassword?: string };
} {
  const errors: { token?: string; password?: string; confirmPassword?: string } = {};
  if (!input.token.trim()) {
    errors.token = 'Reset token is required.';
  }
  const pwErr = validatePasswordStrength(input.password);
  if (pwErr) {
    errors.password = pwErr;
  }
  if (input.confirmPassword !== input.password) {
    errors.confirmPassword = 'Passwords do not match.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export interface RestaurantRegistrationData {
  restaurantName: string;
  category: string;
  description: string;
  restaurantPhone: string;
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string;
  address: string;
  area: string;
  city: string;
  state: string;
  pincode: string;
}

export function validateRestaurantRegistrationStep(
  step: number,
  data: RestaurantRegistrationData,
): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  if (step === 0) {
    if (!data.restaurantName.trim()) {
      errors.restaurantName = 'Restaurant name is required.';
    }
    if (!data.category.trim()) {
      errors.category = 'Restaurant category is required.';
    }
    if (!normalizeIndianPhone(data.restaurantPhone)) {
      errors.restaurantPhone = 'Enter a valid 10-digit contact number.';
    }
  } else if (step === 1) {
    if (!data.ownerName.trim()) {
      errors.ownerName = 'Owner name is required.';
    }
    if (!isValidEmail(data.ownerEmail)) {
      errors.ownerEmail = 'Enter a valid owner email.';
    }
    if (!normalizeIndianPhone(data.ownerPhone)) {
      errors.ownerPhone = 'Enter a valid 10-digit owner phone.';
    }
  } else if (step === 2) {
    if (!data.address.trim()) errors.address = 'Street address is required.';
    if (!data.area.trim()) errors.area = 'Area / locality is required.';
    if (!data.city.trim()) errors.city = 'City is required.';
    if (!data.state.trim()) errors.state = 'State is required.';
    if (!/^\d{6}$/.test(data.pincode.trim())) {
      errors.pincode = 'Enter a valid 6-digit PIN code.';
    }
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
