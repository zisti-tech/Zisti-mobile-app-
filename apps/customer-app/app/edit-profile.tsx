import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Image,
  ScrollView,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { COLORS } from '@zisti/shared';
import { useAuthStore } from '../store/authStore';
import {
  isValidEmail,
  normalizeIndianMobile,
  sanitizePhoneDigits,
} from '../utils/authValidation';
import { profileService } from '../services/profileService';
import { getCustomerApiUrl } from '../utils/apiConfig';

const PRESET_AVATARS = [
  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=400&q=80',
  'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=400&q=80',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&q=80',
  'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=400&q=80',
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&q=80',
];

const GENDERS = ['Male', 'Female', 'Other', 'Prefer not to say'];

export default function EditProfileScreen() {
  const router = useRouter();
  const { user, isAuthenticated, updateProfile } = useAuthStore();
  const isAuthorized = Boolean(isAuthenticated && user && !user.isGuest);

  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(
    user?.phone ? sanitizePhoneDigits(user.phone) : ''
  );
  const [selectedAvatar, setSelectedAvatar] = useState(
    user?.avatarUrl || PRESET_AVATARS[0]
  );
  const [gender, setGender] = useState(user?.gender || 'Male');
  const [dob, setDob] = useState(user?.dob || '15 Aug 1998');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isAuthorized || !getCustomerApiUrl()) return;
    let mounted = true;
    void profileService.fetchProfile().then((res) => {
      if (!mounted || !res.ok) return;
      updateProfile(res.data);
      if (res.data.name) setName(res.data.name);
      if (res.data.email) setEmail(res.data.email);
      if (res.data.phone) setPhone(sanitizePhoneDigits(res.data.phone));
      if (res.data.avatarUrl) setSelectedAvatar(res.data.avatarUrl);
    });
    return () => {
      mounted = false;
    };
  }, [isAuthorized, updateProfile]);

  if (!isAuthorized) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <StatusBar style="dark" />
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 }}>
          <Ionicons name="lock-closed-outline" size={44} color={COLORS.primary} />
          <Text style={{ fontSize: 20, fontWeight: '800', color: COLORS.textPrimary, marginTop: 14 }}>
            Sign In Required
          </Text>
          <Text style={{ fontSize: 13.5, color: COLORS.textMuted, textAlign: 'center', marginTop: 8, marginBottom: 20 }}>
            Please sign in with your Zisti account to view or edit your profile.
          </Text>
          <TouchableOpacity
            onPress={() => router.replace('/(auth)/login')}
            style={{
              backgroundColor: COLORS.primary,
              paddingHorizontal: 24,
              paddingVertical: 12,
              borderRadius: 12,
              marginBottom: 10,
            }}
          >
            <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 15 }}>Log In</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => router.back()}>
            <Text style={{ color: COLORS.textMuted, fontWeight: '600', fontSize: 14 }}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const handleSave = async () => {
    if (!isAuthorized) {
      Alert.alert('Authentication Required', 'Please log in to update your profile.');
      return;
    }
    if (!name.trim()) {
      Alert.alert('Validation Error', 'Full Name cannot be empty.');
      return;
    }
    if (!isValidEmail(email)) {
      Alert.alert('Validation Error', 'Please enter a valid email address.');
      return;
    }
    const formattedPhone = normalizeIndianMobile(phone);
    if (!formattedPhone) {
      Alert.alert(
        'Validation Error',
        'Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.'
      );
      return;
    }

    setIsSaving(true);

    if (getCustomerApiUrl()) {
      const res = await profileService.updateProfile({
        name: name.trim(),
        email: email.trim(),
        phone: formattedPhone,
        avatarUrl: selectedAvatar,
      });
      setIsSaving(false);

      if (!res.ok) {
        Alert.alert('Update Failed', res.message);
        return;
      }

      updateProfile({
        ...res.data,
        gender,
        dob,
      });
    } else if (__DEV__) {
      updateProfile({
        name: name.trim(),
        email: email.trim(),
        phone: formattedPhone,
        avatarUrl: selectedAvatar,
        gender,
        dob,
      });
      setIsSaving(false);
    } else {
      setIsSaving(false);
      Alert.alert(
        'Service Unavailable',
        'Profile update service is not configured yet.'
      );
      return;
    }

    Alert.alert(
      'Profile Updated',
      'Your profile changes have been saved successfully!',
      [
        {
          text: 'OK',
          onPress: () => router.back(),
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        {/* Navigation Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.headerCancelBtn}>
            <Text style={styles.headerCancelText}>Cancel</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Edit Profile</Text>
          <TouchableOpacity
            onPress={handleSave}
            disabled={isSaving}
            style={styles.headerSaveBtn}
          >
            <Text style={[styles.headerSaveText, isSaving && { opacity: 0.6 }]}>
              {isSaving ? 'Saving...' : 'Save'}
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* Avatar Section */}
          <View style={styles.avatarSection}>
            <View style={styles.avatarWrapper}>
              <Image source={{ uri: selectedAvatar }} style={styles.avatarImage} />
              <View style={styles.cameraBadge}>
                <Ionicons name="camera" size={16} color="#FFFFFF" />
              </View>
            </View>
            <Text style={styles.avatarHelpText}>Select an Avatar</Text>

            {/* Preset Avatars Carousel */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.presetsRow}
            >
              {PRESET_AVATARS.map((url, idx) => {
                const isSelected = selectedAvatar === url;
                return (
                  <TouchableOpacity
                    key={idx}
                    activeOpacity={0.8}
                    onPress={() => setSelectedAvatar(url)}
                    style={[
                      styles.presetItem,
                      isSelected && styles.presetItemSelected,
                    ]}
                  >
                    <Image source={{ uri: url }} style={styles.presetImage} />
                    {isSelected && (
                      <View style={styles.checkPill}>
                        <Ionicons name="checkmark" size={10} color="#FFFFFF" />
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {/* Form Fields Section */}
          <View style={styles.formCard}>
            <Text style={styles.sectionHeading}>Personal Details</Text>

            {/* Full Name */}
            <Text style={styles.inputLabel}>Full Name</Text>
            <View style={styles.inputBox}>
              <Ionicons name="person-outline" size={18} color={COLORS.textMuted} style={styles.inputIcon} />
              <TextInput
                style={styles.textInput}
                value={name}
                onChangeText={setName}
                placeholder="Enter your full name"
                placeholderTextColor={COLORS.textMuted}
              />
            </View>

            {/* Email Address */}
            <Text style={[styles.inputLabel, { marginTop: 16 }]}>Email Address</Text>
            <View style={styles.inputBox}>
              <Ionicons name="mail-outline" size={18} color={COLORS.textMuted} style={styles.inputIcon} />
              <TextInput
                style={styles.textInput}
                value={email}
                onChangeText={setEmail}
                placeholder="name@example.com"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>

            {/* Mobile Number */}
            <Text style={[styles.inputLabel, { marginTop: 16 }]}>Mobile Number</Text>
            <View style={styles.phoneInputRow}>
              <View style={styles.countryCodeBox}>
                <Text style={styles.flagEmoji}>🇮🇳</Text>
                <Text style={styles.countryCodeText}>+91</Text>
              </View>
              <TextInput
                style={styles.phoneInput}
                value={phone}
                onChangeText={setPhone}
                placeholder="10-digit mobile number"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="phone-pad"
                maxLength={10}
              />
            </View>

            {/* Date of Birth */}
            <Text style={[styles.inputLabel, { marginTop: 16 }]}>Date of Birth</Text>
            <View style={styles.inputBox}>
              <Ionicons name="calendar-outline" size={18} color={COLORS.textMuted} style={styles.inputIcon} />
              <TextInput
                style={styles.textInput}
                value={dob}
                onChangeText={setDob}
                placeholder="e.g. 15 Aug 1998"
                placeholderTextColor={COLORS.textMuted}
              />
            </View>

            {/* Gender Selection */}
            <Text style={[styles.inputLabel, { marginTop: 16 }]}>Gender</Text>
            <View style={styles.genderRow}>
              {GENDERS.map((g) => {
                const isSelected = gender === g;
                return (
                  <TouchableOpacity
                    key={g}
                    style={[styles.genderPill, isSelected && styles.genderPillSelected]}
                    onPress={() => setGender(g)}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.genderPillText,
                        isSelected && styles.genderPillTextSelected,
                      ]}
                    >
                      {g}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Save Button */}
          <TouchableOpacity
            style={[styles.saveCtaBtn, isSaving && { opacity: 0.7 }]}
            activeOpacity={0.9}
            onPress={handleSave}
            disabled={isSaving}
          >
            <Text style={styles.saveCtaBtnText}>
              {isSaving ? 'Saving Changes...' : 'Save Profile Changes'}
            </Text>
          </TouchableOpacity>

          <View style={{ height: 30 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EEEEEE',
  },
  headerCancelBtn: {
    padding: 4,
  },
  headerCancelText: {
    fontSize: 15,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  headerSaveBtn: {
    padding: 4,
  },
  headerSaveText: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.primary,
  },
  scrollContent: {
    padding: 16,
    gap: 16,
  },
  avatarSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  avatarWrapper: {
    position: 'relative',
    marginBottom: 10,
  },
  avatarImage: {
    width: 90,
    height: 90,
    borderRadius: 45,
    borderWidth: 3,
    borderColor: COLORS.primary,
  },
  cameraBadge: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    backgroundColor: COLORS.primary,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  avatarHelpText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  presetsRow: {
    paddingHorizontal: 16,
    gap: 12,
  },
  presetItem: {
    position: 'relative',
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  presetItemSelected: {
    borderColor: COLORS.primary,
    transform: [{ scale: 1.08 }],
  },
  presetImage: {
    width: '100%',
    height: '100%',
    borderRadius: 24,
  },
  checkPill: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: COLORS.primary,
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  inputIcon: {
    marginRight: 10,
  },
  textInput: {
    flex: 1,
    fontSize: 14.5,
    color: COLORS.textPrimary,
  },
  phoneInputRow: {
    flexDirection: 'row',
  },
  countryCodeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 12,
    marginRight: 10,
  },
  flagEmoji: {
    fontSize: 18,
    marginRight: 6,
  },
  countryCodeText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  phoneInput: {
    flex: 1,
    backgroundColor: '#F9FAFB',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  genderRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  genderPill: {
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  genderPillSelected: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primary,
  },
  genderPillText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  genderPillTextSelected: {
    color: COLORS.primary,
    fontWeight: '700',
  },
  saveCtaBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  saveCtaBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
});
