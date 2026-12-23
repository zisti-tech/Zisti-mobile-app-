import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  RESTAURANT_COLORS,
  RESTAURANT_RADII,
  RESTAURANT_SPACING,
  RESTAURANT_TYPOGRAPHY,
  TOUCH_TARGET_MIN,
} from '../theme/tokens';
import {
  Card,
  Divider,
  ErrorState,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
} from '../components/ui';
import { useRestaurantStore } from '../store/restaurantStore';
import {
  RestaurantRegistrationData,
  validateRestaurantRegistrationStep,
} from '../utils/restaurantAuthValidation';

const STEPS = [
  'Restaurant Info',
  'Owner Details',
  'Location',
  'Review & Submit',
];

export default function RestaurantRegistrationScreen() {
  const router = useRouter();
  const {
    partner,
    pendingEmail,
    isAuthLoading,
    submitRestaurantRegistration,
  } = useRestaurantStore();

  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<string | null>(null);

  const [form, setForm] = useState<RestaurantRegistrationData>({
    restaurantName: '',
    category: 'Indian & Multi-Cuisine',
    description: '',
    restaurantPhone: '',
    ownerName: partner.ownerName || '',
    ownerEmail: pendingEmail || partner.email || '',
    ownerPhone: partner.phone || '',
    address: '',
    area: '',
    city: '',
    state: '',
    pincode: '',
  });

  const updateField = (key: keyof RestaurantRegistrationData, val: string) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleNext = async () => {
    setApiError(null);
    if (step < 3) {
      const check = validateRestaurantRegistrationStep(step, form);
      if (!check.valid) {
        setErrors(check.errors);
        return;
      }
      setErrors({});
      setStep((s) => s + 1);
      return;
    }

    if (isAuthLoading) return;
    const res = await submitRestaurantRegistration(form);
    if (!res.ok) {
      setApiError(res.message);
      return;
    }
    router.replace('/registration-status');
  };

  return (
    <ScreenContainer edges={['top', 'bottom']} keyboardAware>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => (step > 0 ? setStep((s) => s - 1) : router.back())}
          style={styles.backBtn}
          accessibilityLabel="Back"
        >
          <Ionicons
            name="arrow-back"
            size={22}
            color={RESTAURANT_COLORS.textPrimary}
          />
        </TouchableOpacity>
        <View>
          <Text style={RESTAURANT_TYPOGRAPHY.sectionTitle}>
            Restaurant Registration
          </Text>
          <Text style={RESTAURANT_TYPOGRAPHY.caption}>
            Step {step + 1} of {STEPS.length}: {STEPS[step]}
          </Text>
        </View>
      </View>

      {/* Progress Bar */}
      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            { width: `${((step + 1) / STEPS.length) * 100}%` },
          ]}
        />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scroll}
      >
        {apiError ? (
          <ErrorState
            title="Submission Error"
            message={apiError}
            retryLabel="Dismiss"
            onRetry={() => setApiError(null)}
          />
        ) : null}

        <Card style={styles.card}>
          {step === 0 ? (
            <>
              <Text style={styles.label}>Restaurant Name *</Text>
              <TextInput
                style={[styles.input, errors.restaurantName && styles.inputError]}
                value={form.restaurantName}
                onChangeText={(v) => updateField('restaurantName', v)}
                placeholder="e.g. Spice Villa"
              />
              {errors.restaurantName ? (
                <Text style={styles.errorText}>{errors.restaurantName}</Text>
              ) : null}

              <Text style={styles.label}>Restaurant Type / Category *</Text>
              <TextInput
                style={[styles.input, errors.category && styles.inputError]}
                value={form.category}
                onChangeText={(v) => updateField('category', v)}
                placeholder="North Indian, Biryani, Cafe"
              />
              {errors.category ? (
                <Text style={styles.errorText}>{errors.category}</Text>
              ) : null}

              <Text style={styles.label}>Contact Phone *</Text>
              <TextInput
                style={[
                  styles.input,
                  errors.restaurantPhone && styles.inputError,
                ]}
                value={form.restaurantPhone}
                onChangeText={(v) => updateField('restaurantPhone', v)}
                keyboardType="phone-pad"
                placeholder="9876543210"
              />
              {errors.restaurantPhone ? (
                <Text style={styles.errorText}>{errors.restaurantPhone}</Text>
              ) : null}

              <Text style={styles.label}>Short Description</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={form.description}
                onChangeText={(v) => updateField('description', v)}
                multiline
                placeholder="Specialty dishes, dining style"
              />
            </>
          ) : null}

          {step === 1 ? (
            <>
              <Text style={styles.label}>Owner Full Name *</Text>
              <TextInput
                style={[styles.input, errors.ownerName && styles.inputError]}
                value={form.ownerName}
                onChangeText={(v) => updateField('ownerName', v)}
              />
              {errors.ownerName ? (
                <Text style={styles.errorText}>{errors.ownerName}</Text>
              ) : null}

              <Text style={styles.label}>Owner Email *</Text>
              <TextInput
                style={[styles.input, errors.ownerEmail && styles.inputError]}
                value={form.ownerEmail}
                onChangeText={(v) => updateField('ownerEmail', v)}
                autoCapitalize="none"
                keyboardType="email-address"
              />
              {errors.ownerEmail ? (
                <Text style={styles.errorText}>{errors.ownerEmail}</Text>
              ) : null}

              <Text style={styles.label}>Owner Phone *</Text>
              <TextInput
                style={[styles.input, errors.ownerPhone && styles.inputError]}
                value={form.ownerPhone}
                onChangeText={(v) => updateField('ownerPhone', v)}
                keyboardType="phone-pad"
              />
              {errors.ownerPhone ? (
                <Text style={styles.errorText}>{errors.ownerPhone}</Text>
              ) : null}
            </>
          ) : null}

          {step === 2 ? (
            <>
              <Text style={styles.label}>Street Address *</Text>
              <TextInput
                style={[styles.input, errors.address && styles.inputError]}
                value={form.address}
                onChangeText={(v) => updateField('address', v)}
                placeholder="Building, street, landmark"
              />
              {errors.address ? (
                <Text style={styles.errorText}>{errors.address}</Text>
              ) : null}

              <Text style={styles.label}>Area / Locality *</Text>
              <TextInput
                style={[styles.input, errors.area && styles.inputError]}
                value={form.area}
                onChangeText={(v) => updateField('area', v)}
                placeholder="HSR Layout"
              />
              {errors.area ? (
                <Text style={styles.errorText}>{errors.area}</Text>
              ) : null}

              <View style={styles.twoCol}>
                <View style={styles.col}>
                  <Text style={styles.label}>City *</Text>
                  <TextInput
                    style={[styles.input, errors.city && styles.inputError]}
                    value={form.city}
                    onChangeText={(v) => updateField('city', v)}
                    placeholder="Bengaluru"
                  />
                  {errors.city ? (
                    <Text style={styles.errorText}>{errors.city}</Text>
                  ) : null}
                </View>

                <View style={styles.col}>
                  <Text style={styles.label}>State *</Text>
                  <TextInput
                    style={[styles.input, errors.state && styles.inputError]}
                    value={form.state}
                    onChangeText={(v) => updateField('state', v)}
                    placeholder="Karnataka"
                  />
                  {errors.state ? (
                    <Text style={styles.errorText}>{errors.state}</Text>
                  ) : null}
                </View>
              </View>

              <Text style={styles.label}>PIN Code *</Text>
              <TextInput
                style={[styles.input, errors.pincode && styles.inputError]}
                value={form.pincode}
                onChangeText={(v) => updateField('pincode', v.replace(/\D/g, ''))}
                keyboardType="numeric"
                maxLength={6}
                placeholder="560102"
              />
              {errors.pincode ? (
                <Text style={styles.errorText}>{errors.pincode}</Text>
              ) : null}
            </>
          ) : null}

          {step === 3 ? (
            <View style={styles.reviewCol}>
              <Text style={RESTAURANT_TYPOGRAPHY.cardTitle}>
                Review Registration Details
              </Text>
              <Divider />
              <Text style={styles.reviewItem}>
                Restaurant: {form.restaurantName} ({form.category})
              </Text>
              <Text style={styles.reviewItem}>
                Outlet Phone: {form.restaurantPhone}
              </Text>
              <Text style={styles.reviewItem}>
                Owner: {form.ownerName} • {form.ownerEmail}
              </Text>
              <Text style={styles.reviewItem}>
                Location: {form.address}, {form.area}, {form.city}, {form.state}{' '}
                - {form.pincode}
              </Text>
            </View>
          ) : null}
        </Card>

        <View style={styles.btnRow}>
          {step > 0 ? (
            <SecondaryButton
              label="Previous"
              onPress={() => setStep((s) => s - 1)}
              disabled={isAuthLoading}
              style={styles.prevBtn}
            />
          ) : null}
          <PrimaryButton
            label={step === 3 ? 'Submit Registration' : 'Continue'}
            onPress={handleNext}
            loading={isAuthLoading}
            disabled={isAuthLoading}
            style={styles.nextBtn}
          />
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: RESTAURANT_COLORS.surface,
    paddingHorizontal: RESTAURANT_SPACING.md,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: RESTAURANT_COLORS.border,
    gap: 10,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: RESTAURANT_RADII.md,
    backgroundColor: RESTAURANT_COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    height: 4,
    backgroundColor: RESTAURANT_COLORS.surfaceMuted,
  },
  progressFill: {
    height: '100%',
    backgroundColor: RESTAURANT_COLORS.accent,
  },
  scroll: {
    paddingHorizontal: RESTAURANT_SPACING.screen,
    paddingVertical: RESTAURANT_SPACING.md,
    gap: RESTAURANT_SPACING.md,
  },
  card: {
    padding: RESTAURANT_SPACING.screen,
    gap: 8,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '700',
    color: RESTAURANT_COLORS.textSecondary,
    marginTop: 4,
  },
  input: {
    minHeight: TOUCH_TARGET_MIN,
    backgroundColor: RESTAURANT_COLORS.background,
    borderWidth: 1,
    borderColor: RESTAURANT_COLORS.border,
    borderRadius: RESTAURANT_RADII.md,
    paddingHorizontal: 14,
    fontSize: 14.5,
    color: RESTAURANT_COLORS.textPrimary,
  },
  textArea: {
    minHeight: 80,
    paddingTop: 10,
    textAlignVertical: 'top',
  },
  inputError: {
    borderColor: RESTAURANT_COLORS.error,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    color: RESTAURANT_COLORS.error,
  },
  twoCol: {
    flexDirection: 'row',
    gap: 10,
  },
  col: {
    flex: 1,
    gap: 4,
  },
  reviewCol: {
    gap: 8,
  },
  reviewItem: {
    ...RESTAURANT_TYPOGRAPHY.body,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  prevBtn: {
    flex: 1,
  },
  nextBtn: {
    flex: 1.5,
  },
});
