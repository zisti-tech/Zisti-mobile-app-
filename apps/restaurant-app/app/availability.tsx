import React from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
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
import { Card, ScreenContainer, SectionHeader } from '../components/ui';
import { useRestaurantStore } from '../store/restaurantStore';

const PREP_OPTIONS = [15, 20, 25, 35, 45];

export default function AvailabilityScreen() {
  const router = useRouter();
  const partner = useRestaurantStore((s) => s.partner);
  const isStatusUpdating = useRestaurantStore((s) => s.isStatusUpdating);
  const toggleOnline = useRestaurantStore((s) => s.toggleOnline);
  const updatePartnerSettings = useRestaurantStore(
    (s) => s.updatePartnerSettings,
  );

  const handleToggleOnline = async () => {
    const res = await toggleOnline();
    if (!res.ok) {
      Alert.alert('Status Update Failed', res.message);
    }
  };

  return (
    <ScreenContainer edges={['top', 'bottom']}>
      <StatusBar style="dark" />

      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backBtn}
          accessibilityLabel="Go back"
        >
          <Ionicons
            name="arrow-back"
            size={22}
            color={RESTAURANT_COLORS.textPrimary}
          />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Availability & Kitchen Hours</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        <Card>
          <View style={styles.switchRow}>
            <View style={styles.switchTextCol}>
              <Text style={styles.cardTitle}>Accepting Orders (Online)</Text>
              <Text style={RESTAURANT_TYPOGRAPHY.caption}>
                Switch off temporarily to pause incoming customer orders.
              </Text>
            </View>
            <Switch
              value={partner.isOnline}
              disabled={isStatusUpdating}
              onValueChange={() => void handleToggleOnline()}
              trackColor={{
                false: RESTAURANT_COLORS.errorBorder,
                true: RESTAURANT_COLORS.successBorder,
              }}
              thumbColor={
                partner.isOnline
                  ? RESTAURANT_COLORS.success
                  : RESTAURANT_COLORS.error
              }
            />
          </View>
        </Card>

        <Card>
          <View style={styles.switchRow}>
            <View style={styles.switchTextCol}>
              <Text style={styles.cardTitle}>Kitchen Rush Mode</Text>
              <Text style={RESTAURANT_TYPOGRAPHY.caption}>
                Adds +10 mins buffer to delivery estimates during peak hours.
              </Text>
            </View>
            <Switch
              value={partner.busyMode}
              onValueChange={(busyMode) => updatePartnerSettings({ busyMode })}
              trackColor={{
                false: RESTAURANT_COLORS.borderStrong,
                true: RESTAURANT_COLORS.warningBorder,
              }}
              thumbColor={
                partner.busyMode
                  ? RESTAURANT_COLORS.warning
                  : RESTAURANT_COLORS.surface
              }
            />
          </View>
        </Card>

        <Card>
          <Text style={styles.cardTitle}>Standard Preparation Time</Text>
          <Text style={RESTAURANT_TYPOGRAPHY.caption}>
            Shown to customers and delivery partners
          </Text>
          <View style={styles.chipRow}>
            {PREP_OPTIONS.map((mins) => {
              const selected = partner.prepTimeMins === mins;
              return (
                <TouchableOpacity
                  key={mins}
                  style={[styles.chip, selected && styles.chipSelected]}
                  onPress={() => updatePartnerSettings({ prepTimeMins: mins })}
                >
                  <Text
                    style={[
                      styles.chipText,
                      selected && styles.chipTextSelected,
                    ]}
                  >
                    {mins} mins
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Card>

        <SectionHeader title="Operating Schedule" />
        <Card padded={false}>
          <View style={styles.hourRow}>
            <Text style={RESTAURANT_TYPOGRAPHY.secondary}>Opening Time</Text>
            <Text style={styles.hourValue}>{partner.openingHours}</Text>
          </View>
          <View style={styles.hourRow}>
            <Text style={RESTAURANT_TYPOGRAPHY.secondary}>Closing Time</Text>
            <Text style={styles.hourValue}>{partner.closingHours}</Text>
          </View>
          <View style={[styles.hourRow, styles.hourRowLast]}>
            <Text style={RESTAURANT_TYPOGRAPHY.secondary}>Service Days</Text>
            <Text style={styles.hourValue}>Mon – Sun</Text>
          </View>
        </Card>

        <View style={{ height: 24 }} />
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
    gap: 8,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: RESTAURANT_RADII.md,
    backgroundColor: RESTAURANT_COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    ...RESTAURANT_TYPOGRAPHY.sectionTitle,
  },
  scroll: {
    paddingHorizontal: RESTAURANT_SPACING.screen,
    paddingTop: RESTAURANT_SPACING.md,
    gap: RESTAURANT_SPACING.md,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  switchTextCol: {
    flex: 1,
    marginRight: 12,
    gap: 3,
  },
  cardTitle: {
    ...RESTAURANT_TYPOGRAPHY.cardTitle,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  chip: {
    minHeight: TOUCH_TARGET_MIN - 6,
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RESTAURANT_RADII.pill,
    backgroundColor: RESTAURANT_COLORS.background,
    borderWidth: 1,
    borderColor: RESTAURANT_COLORS.border,
  },
  chipSelected: {
    backgroundColor: RESTAURANT_COLORS.accent,
    borderColor: RESTAURANT_COLORS.accent,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '700',
    color: RESTAURANT_COLORS.textPrimary,
  },
  chipTextSelected: {
    color: RESTAURANT_COLORS.white,
  },
  hourRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: RESTAURANT_SPACING.md,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: RESTAURANT_COLORS.border,
  },
  hourRowLast: {
    borderBottomWidth: 0,
  },
  hourValue: {
    fontSize: 14,
    fontWeight: '700',
    color: RESTAURANT_COLORS.textPrimary,
  },
});
