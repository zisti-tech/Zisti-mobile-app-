import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { COLORS, formatINR } from '@zisti/shared';
import { ScratchPuzzleCard } from '../components/ScratchPuzzleCard';
import { useAuthStore } from '../store/authStore';
import { useRewardsStore } from '../store/rewardsStore';
import { useCartStore } from '../store/cartStore';
import { scratchService } from '../services/scratchService';
import { getCustomerApiUrl } from '../utils/apiConfig';

export default function RewardsScreen() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuthStore();
  const customerId = !isAuthenticated || user?.isGuest ? 'cust-101' : user?.id || 'cust-101';

  const {
    ensureCustomer,
    getCurrentCard,
    getCards,
    getRewardCodes,
    isLoadingRewards,
    rewardsError,
    loadCloudScratchState,
    claimCloudScratchCard,
    qualifyOrder,
    scratchCard,
    redeemCode,
  } = useRewardsStore();

  const { applyCoupon } = useCartStore();
  const [manualCode, setManualCode] = useState('');
  const [scrollEnabled, setScrollEnabled] = useState(true);

  const apiConfigured = Boolean(getCustomerApiUrl());
  const isSignedIn = Boolean(isAuthenticated && !user?.isGuest && user?.id);

  useEffect(() => {
    if (apiConfigured && isSignedIn) {
      void loadCloudScratchState(customerId);
    } else if (!apiConfigured) {
      ensureCustomer(customerId);
    }
  }, [apiConfigured, isSignedIn, customerId, ensureCustomer, loadCloudScratchState]);

  const currentCard = getCurrentCard(customerId);
  const allCards = getCards(customerId);
  const rewardCodes = getRewardCodes(customerId);

  const handleScratch = async (cardId: string): Promise<boolean> => {
    if (apiConfigured && !isSignedIn) {
      Alert.alert('Sign In Required', 'Please sign in with your Zisti account to claim Scratch & Win rewards.');
      return false;
    }
    const res = apiConfigured
      ? await claimCloudScratchCard(customerId, cardId)
      : scratchCard(customerId, cardId);
    if (res.success && res.rewardCode) {
      Alert.alert(
        '🎉 Code Revealed!',
        `Your unique reward code is ${res.rewardCode.code} (Flat ₹${res.rewardCode.discountAmount} OFF). Saved to My Coupons!`
      );
      return true;
    }
    if (res.error) {
      Alert.alert('Cannot Scratch', res.error);
    }
    return false;
  };

  const handleRedeem = (code: string) => {
    const res = redeemCode({
      customerId,
      code,
      orderReference: `Z${Math.floor(100000 + Math.random() * 900000)}`,
      orderAmount: 250,
    });
    if (res.success) {
      Alert.alert(
        'Reward Redeemed!',
        `Code ${code} (${formatINR(res.discountAmount || 0)} OFF) is now marked USED.`
      );
    } else {
      Alert.alert('Redemption Rejected', res.error || 'Unable to redeem code.');
    }
  };

  const handleApplyToCart = (code: string) => {
    const record = rewardCodes.find((r) => r.code === code);
    if (!record || record.status === 'USED') {
      Alert.alert('Unavailable', 'This code has already been used.');
      return;
    }
    applyCoupon({
      code: record.code,
      title: record.title,
      description: 'Scratch & Win single-use reward',
      flatDiscount: record.discountAmount,
      minOrderValue: record.minOrderValue,
    });
    Alert.alert('Applied to Cart', `Reward code ${code} applied to your cart!`, [
      { text: 'Open Cart', onPress: () => router.push('/cart') },
      { text: 'Stay Here', style: 'cancel' },
    ]);
  };

  const handleManualRedeem = async () => {
    const code = manualCode.trim().toUpperCase();
    if (!code) return;
    if (apiConfigured) {
      const res = await scratchService.validateRewardCode({ code });
      if (res.ok && res.data.valid) {
        Alert.alert(
          'Reward Validated!',
          `Code ${res.data.code} (${formatINR(res.data.discountAmount)} OFF) is valid and ready to apply in Cart.`
        );
      } else {
        Alert.alert(
          'Validation Rejected',
          !res.ok ? res.message : 'This reward code is invalid or already redeemed.'
        );
      }
      setManualCode('');
      return;
    }
    handleRedeem(code);
    setManualCode('');
  };

  const simulateOrder = (amount: number, status: 'DELIVERED' | 'CANCELLED') => {
    const orderId = `SIM-${Date.now()}-${Math.floor(Math.random() * 100)}`;
    const res = qualifyOrder({
      customerId,
      orderId,
      orderAmount: amount,
      orderStatus: status,
    });

    if (res.qualified) {
      Alert.alert(
        res.cardReadyToScratch ? '🎉 Scratch Card Unlocked!' : '🧩 Puzzle Piece Unlocked!',
        res.cardReadyToScratch
          ? '4/4 qualifying orders completed! Tap the scratch card above to reveal your unique code.'
          : `₹${amount} delivered order unlocked piece ${res.pieceUnlocked}/4.`
      );
    } else {
      Alert.alert(
        'Order Did Not Qualify',
        res.reason === 'MINIMUM_ORDER_VALUE_NOT_MET'
          ? `Order of ₹${amount} is below the ₹200 minimum requirement.`
          : `Orders with status "${status}" do not earn Scratch & Win progress.`
      );
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Scratch & Win Rewards</Text>
        <View style={{ width: 32 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        scrollEnabled={scrollEnabled}
        contentContainerStyle={styles.scrollContent}
      >
        {isLoadingRewards ? (
          <View style={styles.sectionCard}>
            <Text style={styles.sectionSub}>Loading your scratch rewards...</Text>
          </View>
        ) : rewardsError ? (
          <View style={styles.sectionCard}>
            <Text style={[styles.sectionSub, { color: '#DC2626' }]}>{rewardsError}</Text>
            <TouchableOpacity
              onPress={() => void loadCloudScratchState(customerId)}
              style={{ marginTop: 8, alignSelf: 'flex-start' }}
            >
              <Text style={{ color: COLORS.primary, fontWeight: '700', fontSize: 13 }}>
                Retry
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {/* Active 4-Piece Puzzle / Scratch Card */}
        {apiConfigured && !isSignedIn ? (
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Sign In to Unlock Scratch & Win</Text>
            <Text style={styles.sectionSub}>
              Place 4 qualifying ₹200+ orders while signed in to unlock and scratch reward cards.
            </Text>
            <TouchableOpacity
              onPress={() => router.push('/(auth)/login')}
              style={{
                marginTop: 12,
                backgroundColor: COLORS.primary,
                paddingHorizontal: 18,
                paddingVertical: 11,
                borderRadius: 10,
                alignSelf: 'flex-start',
              }}
            >
              <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13.5 }}>
                Log In to View Rewards
              </Text>
            </TouchableOpacity>
          </View>
        ) : currentCard ? (
          <ScratchPuzzleCard
            key={currentCard.id}
            card={currentCard}
            onScratch={handleScratch}
            onRedeem={handleRedeem}
            onApplyToCart={handleApplyToCart}
            onScratchStart={() => setScrollEnabled(false)}
            onScratchEnd={() => setScrollEnabled(true)}
          />
        ) : !isLoadingRewards && !rewardsError ? (
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>No Active Scratch Card</Text>
            <Text style={styles.sectionSub}>
              Place ₹200+ orders to start unlocking your 4-piece Scratch & Win puzzle.
            </Text>
          </View>
        ) : null}

        {/* My Coupons & Reward Codes Section */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>My Reward Codes & Coupons</Text>
          <Text style={styles.sectionSub}>
            Every completed scratch card generates a unique single-use code.
          </Text>

          {/* Manual Code Redeem Verification */}
          <View style={styles.manualRow}>
            <TextInput
              style={styles.manualInput}
              placeholder="Enter reward code (e.g. ZISTI-A8K29)"
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="characters"
              value={manualCode}
              onChangeText={setManualCode}
            />
            <TouchableOpacity style={styles.manualBtn} onPress={handleManualRedeem}>
              <Text style={styles.manualBtnText}>Redeem</Text>
            </TouchableOpacity>
          </View>

          {allCards.length === 0 ? (
            <Text style={styles.emptyText}>No scratch cards yet.</Text>
          ) : (
            <View style={styles.tableContainer}>
              {allCards.map((c) => {
                const codeText = c.rewardCode?.code || 'Locked (0/4–3/4)';
                const statusLabel =
                  c.status === 'REDEEMED'
                    ? 'Redeemed'
                    : c.status === 'AVAILABLE'
                    ? 'Available'
                    : c.status === 'READY_TO_SCRATCH'
                    ? 'Ready'
                    : 'Locked';

                return (
                  <View key={c.id} style={styles.rewardRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardNumText}>Card #{c.cardNumber}</Text>
                      <Text style={styles.codeLabel}>{codeText}</Text>
                      {c.rewardCode?.orderReference && (
                        <Text style={styles.orderRefText}>
                          Order #{c.rewardCode.orderReference}
                        </Text>
                      )}
                    </View>

                    <View style={styles.rowRight}>
                      <View
                        style={[
                          styles.statusBadge,
                          statusLabel === 'Available' && { backgroundColor: '#DCFCE7' },
                          statusLabel === 'Ready' && { backgroundColor: '#FEF3C7' },
                          statusLabel === 'Redeemed' && { backgroundColor: '#E5E7EB' },
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusBadgeText,
                            statusLabel === 'Available' && { color: '#15803D' },
                            statusLabel === 'Ready' && { color: '#B45309' },
                          ]}
                        >
                          {statusLabel}
                        </Text>
                      </View>

                      {c.status === 'AVAILABLE' && c.rewardCode && (
                        <TouchableOpacity
                          style={styles.smallRedeemBtn}
                          onPress={() => handleRedeem(c.rewardCode!.code)}
                        >
                          <Text style={styles.smallRedeemText}>Redeem</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>

        {/* Interactive Qualification Demo Box (Dev Only) */}
        {__DEV__ && (
          <View style={styles.demoCard}>
            <View style={styles.demoHeader}>
              <Ionicons name="flask-outline" size={18} color="#92400E" />
              <Text style={styles.demoTitle}>Test Order Qualification Rules</Text>
            </View>
            <Text style={styles.demoDesc}>
              Orders of ₹200+ (Delivered) unlock 1 piece. Orders below ₹200 or cancelled never qualify.
            </Text>

            <View style={styles.demoBtnRow}>
              <TouchableOpacity
                style={[styles.demoBtn, { backgroundColor: COLORS.success }]}
                onPress={() => simulateOrder(250, 'DELIVERED')}
              >
                <Text style={styles.demoBtnText}>+ ₹250 Delivered</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.demoBtn, { backgroundColor: '#6B7280' }]}
                onPress={() => simulateOrder(199, 'DELIVERED')}
              >
                <Text style={styles.demoBtnText}>Test ₹199 Order</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.demoBtn, { backgroundColor: '#EF4444' }]}
                onPress={() => simulateOrder(350, 'CANCELLED')}
              >
                <Text style={styles.demoBtnText}>Test Cancelled</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        <View style={{ height: 30 }} />
      </ScrollView>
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
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EEEEEE',
  },
  backBtn: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  scrollContent: {
    padding: 16,
    gap: 16,
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  sectionSub: {
    fontSize: 12.5,
    color: COLORS.textMuted,
    marginTop: 2,
    marginBottom: 14,
  },
  manualRow: {
    flexDirection: 'row',
    marginBottom: 14,
  },
  manualInput: {
    flex: 1,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13.5,
    color: COLORS.textPrimary,
  },
  manualBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingHorizontal: 16,
    justifyContent: 'center',
    marginLeft: 8,
  },
  manualBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  tableContainer: {
    gap: 10,
  },
  rewardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#EEEEEE',
  },
  cardNumText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  codeLabel: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 2,
  },
  orderRefText: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  rowRight: {
    alignItems: 'flex-end',
    gap: 6,
  },
  statusBadge: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusBadgeText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: COLORS.textSecondary,
  },
  smallRedeemBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
  },
  smallRedeemText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '700',
  },
  emptyText: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
    paddingVertical: 12,
  },
  demoCard: {
    backgroundColor: '#FEF3C7',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  demoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  demoTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#92400E',
    marginLeft: 6,
  },
  demoDesc: {
    fontSize: 12,
    color: '#78350F',
    lineHeight: 17,
    marginBottom: 12,
  },
  demoBtnRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  demoBtn: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
  },
  demoBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
});
