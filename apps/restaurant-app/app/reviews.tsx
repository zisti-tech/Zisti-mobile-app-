import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  LayoutAnimation,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  UIManager,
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
  EmptyState,
  PrimaryButton,
  ScreenContainer,
  SearchBar,
  StatusBadge,
} from '../components/ui';
import { useRestaurantStore } from '../store/restaurantStore';
import {
  computeRatingDistribution,
  filterReviews,
  ReviewFilter,
} from '../utils/profileReviewsHelpers';
import { getRestaurantAuthApiBaseUrl } from '../services/restaurantAuthService';

if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const FILTER_OPTIONS: { key: ReviewFilter; label: string }[] = [
  { key: 'ALL', label: 'All' },
  { key: 'UNREPLIED', label: 'Needs Reply' },
  { key: 'REPLIED', label: 'Replied' },
];

export default function ReviewsScreen() {
  const router = useRouter();
  const partner = useRestaurantStore((s) => s.partner);
  const reviews = useRestaurantStore((s) => s.reviews);
  const isReviewsLoading = useRestaurantStore((s) => s.isReviewsLoading);
  const reviewsError = useRestaurantStore((s) => s.reviewsError);
  const loadRestaurantReviews = useRestaurantStore((s) => s.loadRestaurantReviews);
  const replyToReview = useRestaurantStore((s) => s.replyToReview);
  const repliesSupported = !getRestaurantAuthApiBaseUrl() && __DEV__;

  useEffect(() => {
    void loadRestaurantReviews();
  }, [loadRestaurantReviews]);

  const [filter, setFilter] = useState<ReviewFilter>('ALL');
  const [search, setSearch] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const distribution = useMemo(
    () => computeRatingDistribution(reviews),
    [reviews],
  );

  const filteredReviews = useMemo(
    () => filterReviews(reviews, { filter, search }),
    [reviews, filter, search],
  );

  const handleSelectFilter = useCallback((next: ReviewFilter) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setFilter(next);
  }, []);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await loadRestaurantReviews();
    } finally {
      setIsRefreshing(false);
    }
  }, [loadRestaurantReviews]);

  const handleSendReply = useCallback(
    (reviewId: string) => {
      const text = (replyDrafts[reviewId] || '').trim();
      if (!text) return;
      replyToReview(reviewId, text);
      setReplyDrafts((prev) => ({ ...prev, [reviewId]: '' }));
    },
    [replyDrafts, replyToReview],
  );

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
        <Text style={styles.headerTitle}>Customer Reviews</Text>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scroll}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              tintColor={RESTAURANT_COLORS.accent}
              colors={[RESTAURANT_COLORS.accent]}
            />
          }
        >
          {/* Rating Summary & Distribution */}
          <Card style={styles.summaryCard}>
            <View style={styles.summaryLeft}>
              <Text style={styles.ratingHero}>{partner.rating} ★</Text>
              <Text style={RESTAURANT_TYPOGRAPHY.caption}>
                {partner.ratingCount} verified ratings
              </Text>
              <Text style={styles.reviewCountSub}>
                {reviews.length} recent{' '}
                {reviews.length === 1 ? 'review' : 'reviews'}
              </Text>
            </View>

            <View style={styles.summaryDivider} />

            <View style={styles.distCol}>
              {distribution.map((row) => (
                <View key={row.star} style={styles.distRow}>
                  <Text style={styles.distStar}>{row.star}★</Text>
                  <View style={styles.distTrack}>
                    <View
                      style={[
                        styles.distFill,
                        { width: `${row.percent}%` },
                      ]}
                    />
                  </View>
                  <Text style={styles.distCount}>{row.count}</Text>
                </View>
              ))}
            </View>
          </Card>

          <SearchBar
            value={search}
            onChangeText={setSearch}
            placeholder="Search reviews, dishes, or order ID..."
          />

          <View style={styles.filterRow}>
            {FILTER_OPTIONS.map((opt) => {
              const active = filter === opt.key;
              return (
                <TouchableOpacity
                  key={opt.key}
                  style={[styles.filterPill, active && styles.filterPillActive]}
                  activeOpacity={0.8}
                  onPress={() => handleSelectFilter(opt.key)}
                >
                  <Text
                    style={[
                      styles.filterText,
                      active && styles.filterTextActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {isReviewsLoading && reviews.length === 0 ? (
            <Card style={{ alignItems: 'center', paddingVertical: 24, gap: 8 }}>
              <ActivityIndicator size="large" color={RESTAURANT_COLORS.accent} />
              <Text style={RESTAURANT_TYPOGRAPHY.caption}>
                Loading customer reviews...
              </Text>
            </Card>
          ) : reviewsError && reviews.length === 0 ? (
            <EmptyState
              icon="cloud-offline-outline"
              title="Could not load reviews"
              description={reviewsError}
              actionLabel="Retry"
              onActionPress={() => void loadRestaurantReviews()}
            />
          ) : filteredReviews.length === 0 ? (
            <EmptyState
              icon="chatbubble-ellipses-outline"
              title="No matching reviews"
              description="Customer reviews matching your filter will appear here."
              actionLabel={
                filter !== 'ALL' || search ? 'Reset Filters' : undefined
              }
              onActionPress={
                filter !== 'ALL' || search
                  ? () => {
                      setFilter('ALL');
                      setSearch('');
                    }
                  : undefined
              }
            />
          ) : (
            filteredReviews.map((rev) => {
              const isReplied = Boolean(rev.reply && rev.reply.trim());
              return (
                <Card key={rev.id} style={styles.reviewCard}>
                  <View style={styles.topRow}>
                    <View style={styles.custCol}>
                      <Text style={styles.custName}>{rev.customerName}</Text>
                      <Text style={RESTAURANT_TYPOGRAPHY.caption}>
                        Order #{rev.orderId} • {rev.createdAt}
                      </Text>
                    </View>
                    <View style={styles.badgesCol}>
                      <StatusBadge
                        label={`${rev.rating} ★`}
                        tone={rev.rating >= 4 ? 'success' : 'warning'}
                      />
                      <StatusBadge
                        label={isReplied ? 'Replied' : 'Needs Reply'}
                        tone={isReplied ? 'neutral' : 'accent'}
                      />
                    </View>
                  </View>

                  <Text style={styles.comment}>{rev.comment}</Text>

                  <Text style={styles.itemsText}>
                    Ordered: {rev.orderedItems.join(', ')}
                  </Text>

                  <Divider verticalMargin={10} />

                  {isReplied ? (
                    <View style={styles.replyBox}>
                      <Text style={styles.replyLabel}>YOUR REPLY</Text>
                      <Text style={styles.replyText}>{rev.reply}</Text>
                    </View>
                  ) : repliesSupported ? (
                    <View style={styles.replyInputRow}>
                      <TextInput
                        style={styles.replyInput}
                        placeholder="Write a thoughtful reply..."
                        placeholderTextColor={RESTAURANT_COLORS.textMuted}
                        value={replyDrafts[rev.id] || ''}
                        onChangeText={(txt) =>
                          setReplyDrafts((prev) => ({
                            ...prev,
                            [rev.id]: txt,
                          }))
                        }
                      />
                      <PrimaryButton
                        label="Reply"
                        onPress={() => handleSendReply(rev.id)}
                        disabled={!(replyDrafts[rev.id] || '').trim()}
                        style={styles.sendBtn}
                      />
                    </View>
                  ) : (
                    <Text style={RESTAURANT_TYPOGRAPHY.caption}>
                      Review replies are not yet supported by the cloud backend.
                    </Text>
                  )}
                </Card>
              );
            })
          )}

          <View style={{ height: 24 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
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
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: RESTAURANT_SPACING.md,
    gap: RESTAURANT_SPACING.md,
  },
  summaryLeft: {
    alignItems: 'center',
    minWidth: 100,
    gap: 2,
  },
  ratingHero: {
    ...RESTAURANT_TYPOGRAPHY.metricHero,
    color: RESTAURANT_COLORS.warning,
  },
  reviewCountSub: {
    fontSize: 11.5,
    fontWeight: '700',
    color: RESTAURANT_COLORS.textPrimary,
    marginTop: 2,
  },
  summaryDivider: {
    width: 1,
    height: 82,
    backgroundColor: RESTAURANT_COLORS.border,
  },
  distCol: {
    flex: 1,
    gap: 5,
  },
  distRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  distStar: {
    width: 24,
    fontSize: 11.5,
    fontWeight: '700',
    color: RESTAURANT_COLORS.textSecondary,
  },
  distTrack: {
    flex: 1,
    height: 7,
    borderRadius: 4,
    backgroundColor: RESTAURANT_COLORS.surfaceMuted,
    overflow: 'hidden',
  },
  distFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: RESTAURANT_COLORS.warning,
  },
  distCount: {
    width: 18,
    textAlign: 'right',
    fontSize: 11.5,
    fontWeight: '700',
    color: RESTAURANT_COLORS.textSecondary,
  },
  filterRow: {
    flexDirection: 'row',
    gap: RESTAURANT_SPACING.xs,
  },
  filterPill: {
    flex: 1,
    minHeight: TOUCH_TARGET_MIN - 6,
    borderRadius: RESTAURANT_RADII.pill,
    backgroundColor: RESTAURANT_COLORS.surface,
    borderWidth: 1,
    borderColor: RESTAURANT_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterPillActive: {
    backgroundColor: RESTAURANT_COLORS.textPrimary,
    borderColor: RESTAURANT_COLORS.textPrimary,
  },
  filterText: {
    fontSize: 13,
    fontWeight: '700',
    color: RESTAURANT_COLORS.textSecondary,
  },
  filterTextActive: {
    color: RESTAURANT_COLORS.white,
  },
  reviewCard: {
    padding: RESTAURANT_SPACING.md,
    gap: 8,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  custCol: {
    flex: 1,
    gap: 2,
  },
  custName: {
    fontSize: 15,
    fontWeight: '700',
    color: RESTAURANT_COLORS.textPrimary,
  },
  badgesCol: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
  },
  comment: {
    ...RESTAURANT_TYPOGRAPHY.body,
    lineHeight: 21,
  },
  itemsText: {
    ...RESTAURANT_TYPOGRAPHY.caption,
  },
  replyBox: {
    backgroundColor: RESTAURANT_COLORS.background,
    borderRadius: RESTAURANT_RADII.md,
    borderWidth: 1,
    borderColor: RESTAURANT_COLORS.border,
    padding: 12,
    gap: 4,
  },
  replyLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    color: RESTAURANT_COLORS.textSecondary,
    letterSpacing: 0.6,
  },
  replyText: {
    fontSize: 13.5,
    color: RESTAURANT_COLORS.textPrimary,
    lineHeight: 19,
  },
  replyInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  replyInput: {
    flex: 1,
    minHeight: TOUCH_TARGET_MIN,
    backgroundColor: RESTAURANT_COLORS.background,
    borderWidth: 1,
    borderColor: RESTAURANT_COLORS.border,
    borderRadius: RESTAURANT_RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: RESTAURANT_COLORS.textPrimary,
  },
  sendBtn: {
    minHeight: TOUCH_TARGET_MIN,
    paddingHorizontal: 16,
  },
});
