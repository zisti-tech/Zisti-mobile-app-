import { create } from 'zustand';
import { CustomerUser } from '@zisti/shared';

interface AuthState {
  user: CustomerUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  tempPhone: string;
  tempName: string;
  tempEmail: string;

  // Actions
  setTempAuthData: (data: { phone?: string; name?: string; email?: string }) => void;
  loginWithCredentials: (identifier: string, password: string) => Promise<boolean>;
  sendOtp: (phone: string, name?: string, email?: string) => Promise<boolean>;
  verifyOtp: (otp: string) => Promise<boolean>;
  signup: (name: string, email: string, phone: string, password: string) => Promise<boolean>;
  loginAsGuest: () => void;
  logout: () => void;
  updateProfile: (updates: Partial<CustomerUser>) => void;
}

const DEFAULT_USER: CustomerUser = {
  id: 'cust-101',
  name: 'Rahul Sharma',
  email: 'rahul@gmail.com',
  phone: '+91 98765 43210',
  avatarUrl: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=400&q=80',
  isGuest: false,
};

export const useAuthStore = create<AuthState>((set, get) => ({
  user: DEFAULT_USER,
  isAuthenticated: true,
  isLoading: false,
  tempPhone: '+91 98765 43210',
  tempName: 'Rahul Sharma',
  tempEmail: 'rahul@gmail.com',

  setTempAuthData: (data) => {
    set((state) => ({
      tempPhone: data.phone ?? state.tempPhone,
      tempName: data.name ?? state.tempName,
      tempEmail: data.email ?? state.tempEmail,
    }));
  },

  loginWithCredentials: async (identifier, password) => {
    set({ isLoading: true });
    // Simulate API call latency
    await new Promise((res) => setTimeout(res, 600));

    // Basic validation
    if (identifier.trim().length > 0 && password.length >= 4) {
      const isEmail = identifier.includes('@');
      const loggedUser: CustomerUser = {
        id: `cust-${Date.now()}`,
        name: isEmail ? identifier.split('@')[0] : 'Customer',
        email: isEmail ? identifier : 'user@zisti.com',
        phone: !isEmail ? identifier : '+91 98765 43210',
        avatarUrl: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=400&q=80',
        isGuest: false,
      };
      set({ user: loggedUser, isAuthenticated: true, isLoading: false });
      return true;
    }
    set({ isLoading: false });
    return false;
  },

  sendOtp: async (phone, name = '', email = '') => {
    set({ isLoading: true });
    await new Promise((res) => setTimeout(res, 500));
    set({
      tempPhone: phone,
      tempName: name || get().tempName,
      tempEmail: email || get().tempEmail,
      isLoading: false,
    });
    return true;
  },

  verifyOtp: async (otp) => {
    set({ isLoading: true });
    await new Promise((res) => setTimeout(res, 600));

    // Standard demo OTP is 4821 or any 4 digits entered
    if (otp === '4821' || otp.length === 4) {
      const { tempPhone, tempName, tempEmail } = get();
      const verifiedUser: CustomerUser = {
        id: `cust-${Date.now()}`,
        name: tempName || 'Rahul Sharma',
        email: tempEmail || 'rahul@gmail.com',
        phone: tempPhone || '+91 98765 43210',
        avatarUrl: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=400&q=80',
        isGuest: false,
      };
      set({ user: verifiedUser, isAuthenticated: true, isLoading: false });
      return true;
    }

    set({ isLoading: false });
    return false;
  },

  signup: async (name, email, phone, password) => {
    set({ isLoading: true });
    await new Promise((res) => setTimeout(res, 600));

    if (name.trim() && email.trim() && phone.trim() && password.length >= 4) {
      set({
        tempName: name,
        tempEmail: email,
        tempPhone: phone,
        isLoading: false,
      });
      return true;
    }
    set({ isLoading: false });
    return false;
  },

  loginAsGuest: () => {
    set({
      user: {
        id: 'guest',
        name: 'Guest User',
        email: 'guest@zisti.com',
        phone: '',
        isGuest: true,
      },
      isAuthenticated: false,
    });
  },

  logout: () => {
    set({
      user: null,
      isAuthenticated: false,
    });
  },

  updateProfile: (updates) => {
    const { user } = get();
    if (user) {
      set({ user: { ...user, ...updates } });
    }
  },
}));
