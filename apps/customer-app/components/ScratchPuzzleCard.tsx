import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  Animated,
  PanResponder,
  Easing,
  StyleSheet,
} from 'react-native';
import Svg, {
  ClipPath,
  Defs,
  G,
  Image as SvgImage,
  LinearGradient as SvgLinearGradient,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { COLORS, ScratchCard, formatINR } from '@zisti/shared';

const ZISTI_LOGO = require('../assets/zisti-logo.png');
const ZISTI_PUZZLE_ART = require('../assets/zisti-puzzle-art.png');

const SCRATCH_COLS = 6;
const SCRATCH_ROWS = 4;
const TOTAL_TILES = SCRATCH_COLS * SCRATCH_ROWS; // 24

// Exact 300x180 2x2 interlocking jigsaw paths with crisp 8px dark-purple tray gaps
const JIGSAW_PATHS: Record<1 | 2 | 3 | 4, string> = {
  // Top-Left: rounded outer corner, knob OUT right, socket IN bottom
  1: [
    'M 12 0 L 146 0',
    'L 146 28',
    'C 146 33, 154 27, 160 31',
    'C 166 35, 166 51, 160 55',
    'C 154 59, 146 53, 146 58',
    'L 146 86 L 88 86',
    'C 83 86, 89 78, 85 72',
    'C 81 66, 65 66, 61 72',
    'C 57 78, 63 86, 58 86',
    'L 0 86 L 0 12',
    'Q 0 0 12 0 Z',
  ].join(' '),

  // Top-Right: socket IN left, knob OUT bottom
  2: [
    'M 154 0 L 288 0',
    'Q 300 0 300 12',
    'L 300 86 L 242 86',
    'C 237 86, 243 94, 239 100',
    'C 235 106, 219 106, 215 100',
    'C 211 94, 217 86, 212 86',
    'L 154 86 L 154 58',
    'C 154 53, 162 59, 168 55',
    'C 174 51, 174 35, 168 31',
    'C 162 27, 154 33, 154 28',
    'L 154 0 Z',
  ].join(' '),

  // Bottom-Left: knob OUT top, socket IN right
  3: [
    'M 0 94 L 58 94',
    'C 63 94, 57 86, 61 80',
    'C 65 74, 81 74, 85 80',
    'C 89 86, 83 94, 88 94',
    'L 146 94 L 146 122',
    'C 146 127, 138 121, 132 125',
    'C 126 129, 126 145, 132 149',
    'C 138 153, 146 147, 146 152',
    'L 146 180 L 12 180',
    'Q 0 180 0 168 Z',
  ].join(' '),

  // Bottom-Right: socket IN top, knob OUT left
  4: [
    'M 154 94 L 212 94',
    'C 217 94, 211 102, 215 108',
    'C 219 114, 235 114, 239 108',
    'C 243 102, 237 94, 242 94',
    'L 300 94 L 300 168',
    'Q 300 180 288 180',
    'L 154 180 L 154 152',
    'C 154 147, 146 153, 140 149',
    'C 134 145, 134 129, 140 125',
    'C 146 121, 154 127, 154 122',
    'L 154 94 Z',
  ].join(' '),
};

// Quadrant center offsets relative to board center (normalized -0.25 / +0.25)
const QUADRANT_CENTER_FACTORS: Record<1 | 2 | 3 | 4, { fx: number; fy: number }> = {
  1: { fx: -0.25, fy: -0.25 },
  2: { fx: 0.25, fy: -0.25 },
  3: { fx: -0.25, fy: 0.25 },
  4: { fx: 0.25, fy: 0.25 },
};

const BURST_PARTICLES = [
  { angle: 0, dist: 38, color: '#FDE047', size: 8 },
  { angle: 60, dist: 44, color: '#FFFFFF', size: 6 },
  { angle: 120, dist: 40, color: '#FB923C', size: 8 },
  { angle: 180, dist: 42, color: '#FDE047', size: 7 },
  { angle: 240, dist: 44, color: '#F472B6', size: 7 },
  { angle: 300, dist: 38, color: '#34D399', size: 6 },
];

interface Props {
  card: ScratchCard;
  onScratch: (cardId: string) => boolean | void | Promise<boolean | void>;
  onRedeem?: (code: string) => void;
  onApplyToCart?: (code: string) => void;
  onScratchStart?: () => void;
  onScratchEnd?: () => void;
}

export const ScratchPuzzleCard: React.FC<Props> = ({
  card,
  onScratch,
  onRedeem,
  onApplyToCart,
  onScratchStart,
  onScratchEnd,
}) => {
  const remaining = Math.max(0, 4 - card.piecesUnlocked);

  // Measure exact SVG board pixels so each piece scales/tilts around ITS OWN center
  const [boardLayout, setBoardLayout] = useState({ width: 300, height: 180 });

  // Per-piece animation values (strictly reset on card.id change!)
  const pieceScales = useRef([0, 1, 2, 3].map(() => new Animated.Value(1))).current;
  const pieceTilts = useRef([0, 1, 2, 3].map(() => new Animated.Value(0))).current;
  const pieceOpacities = useRef([0, 1, 2, 3].map(() => new Animated.Value(1))).current;
  const nextPulse = useRef(new Animated.Value(1)).current;
  const glowPulse = useRef(new Animated.Value(0.35)).current;

  // Celebration particle burst when unlocking a piece or completing scratch
  const burstProgress = useRef(new Animated.Value(0)).current;
  const [burstCenter, setBurstCenter] = useState<{ x: number; y: number } | null>(null);

  // Track previous card.id & unlocked count so we never carry interrupted animations across cards
  const prevCardIdRef = useRef<string>(card.id);
  const prevUnlockedRef = useRef<number>(card.piecesUnlocked);

  // Scratch card foil grid animations
  const tileOpacities = useRef(
    Array.from({ length: TOTAL_TILES }, () => new Animated.Value(1))
  ).current;
  const tileScales = useRef(
    Array.from({ length: TOTAL_TILES }, () => new Animated.Value(1))
  ).current;
  const scratchedSetRef = useRef<Set<number>>(new Set());
  const completedScratchRef = useRef(false);
  const padLayoutRef = useRef({ width: 290, height: 174 });

  const [scratchedCount, setScratchedCount] = useState(0);
  const [sparkleVisible, setSparkleVisible] = useState(false);

  const revealScale = useRef(new Animated.Value(0.88)).current;
  const cardEntrance = useRef(new Animated.Value(0.96)).current;
  const foilOverlayOpacity = useRef(new Animated.Value(1)).current;
  const shimmerAnim = useRef(new Animated.Value(-1)).current;
  const badgeFloat = useRef(new Animated.Value(0)).current;

  // Reset all animation values cleanly whenever card.id changes + play crisp staggered entrance
  useEffect(() => {
    scratchedSetRef.current = new Set();
    completedScratchRef.current = false;
    setScratchedCount(0);
    setBurstCenter(null);
    foilOverlayOpacity.setValue(1);
    tileOpacities.forEach((v) => v.setValue(1));
    tileScales.forEach((v) => v.setValue(1));

    if (prevCardIdRef.current !== card.id) {
      prevCardIdRef.current = card.id;
      prevUnlockedRef.current = card.piecesUnlocked;
      pieceScales.forEach((s) => s.stopAnimation());
      pieceTilts.forEach((t) => t.stopAnimation());
      pieceOpacities.forEach((o) => o.stopAnimation());
    }

    // Staggered entrance for the 4 pieces on the board
    cardEntrance.setValue(0.96);
    Animated.spring(cardEntrance, {
      toValue: 1,
      friction: 7,
      tension: 80,
      useNativeDriver: true,
    }).start();

    pieceScales.forEach((s, idx) => {
      s.setValue(0.84);
      pieceTilts[idx].setValue(0);
      pieceOpacities[idx].setValue(0);
    });

    Animated.stagger(
      55,
      pieceScales.map((s, idx) =>
        Animated.parallel([
          Animated.timing(pieceOpacities[idx], {
            toValue: 1,
            duration: 220,
            useNativeDriver: true,
          }),
          Animated.spring(s, {
            toValue: 1,
            friction: 6,
            tension: 95,
            useNativeDriver: true,
          }),
        ])
      )
    ).start();
  }, [
    card.id,
    cardEntrance,
    foilOverlayOpacity,
    pieceOpacities,
    pieceScales,
    pieceTilts,
    tileOpacities,
    tileScales,
  ]);

  // Reset scratch foil when entering READY_TO_SCRATCH
  useEffect(() => {
    if (card.status === 'READY_TO_SCRATCH') {
      scratchedSetRef.current = new Set();
      completedScratchRef.current = false;
      setScratchedCount(0);
      foilOverlayOpacity.setValue(1);
      tileOpacities.forEach((v) => v.setValue(1));
      tileScales.forEach((v) => v.setValue(1));
    }
  }, [card.status, foilOverlayOpacity, tileOpacities, tileScales]);

  // Trigger dramatic piece-unlock snap + sparkle burst when a new order unlocks a piece
  useEffect(() => {
    const prev = prevUnlockedRef.current;
    if (card.piecesUnlocked > prev && prevCardIdRef.current === card.id) {
      const lastIdx = Math.min(3, card.piecesUnlocked - 1);
      const qNum = (lastIdx + 1) as 1 | 2 | 3 | 4;
      const factor = QUADRANT_CENTER_FACTORS[qNum];
      setBurstCenter({
        x: boardLayout.width * (0.5 + factor.fx),
        y: boardLayout.height * (0.5 + factor.fy),
      });
      burstProgress.setValue(0);
      Animated.timing(burstProgress, {
        toValue: 1,
        duration: 650,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start(() => setBurstCenter(null));

      for (let i = prev; i < card.piecesUnlocked; i++) {
        if (i >= 0 && i < 4) {
          pieceScales[i].setValue(0.62);
          pieceTilts[i].setValue(i % 2 === 0 ? -1 : 1);
          Animated.parallel([
            Animated.spring(pieceScales[i], {
              toValue: 1,
              friction: 4.5,
              tension: 110,
              useNativeDriver: true,
            }),
            Animated.timing(pieceTilts[i], {
              toValue: 0,
              duration: 420,
              easing: Easing.out(Easing.back(1.8)),
              useNativeDriver: true,
            }),
          ]).start();
        }
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    prevUnlockedRef.current = card.piecesUnlocked;
  }, [
    card.id,
    card.piecesUnlocked,
    boardLayout.height,
    boardLayout.width,
    burstProgress,
    pieceScales,
    pieceTilts,
  ]);

  // Continuous ambient premium loops (next-piece breathing glow, foil shimmer, revealed coupon float)
  useEffect(() => {
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(nextPulse, {
            toValue: 1.028,
            duration: 950,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(glowPulse, {
            toValue: 0.9,
            duration: 950,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.timing(nextPulse, {
            toValue: 1,
            duration: 950,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(glowPulse, {
            toValue: 0.35,
            duration: 950,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
      ])
    );
    pulseLoop.start();

    const shimmerLoop = Animated.loop(
      Animated.timing(shimmerAnim, {
        toValue: 1,
        duration: 2000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    shimmerLoop.start();

    let floatLoop: Animated.CompositeAnimation | null = null;
    if (card.status === 'AVAILABLE') {
      revealScale.setValue(0.8);
      Animated.spring(revealScale, {
        toValue: 1,
        friction: 4.5,
        tension: 95,
        useNativeDriver: true,
      }).start();

      floatLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(badgeFloat, {
            toValue: -4,
            duration: 1300,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(badgeFloat, {
            toValue: 0,
            duration: 1300,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      );
      floatLoop.start();
    }

    return () => {
      pulseLoop.stop();
      shimmerLoop.stop();
      floatLoop?.stop();
    };
  }, [card.status, nextPulse, glowPulse, shimmerAnim, revealScale, badgeFloat]);

  const padViewRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const padWindowOriginRef = useRef<{ x: number; y: number } | null>(null);
  const onScratchRef = useRef(onScratch);
  const onScratchStartRef = useRef(onScratchStart);
  const onScratchEndRef = useRef(onScratchEnd);
  onScratchRef.current = onScratch;
  onScratchStartRef.current = onScratchStart;
  onScratchEndRef.current = onScratchEnd;

  const resetFoilState = () => {
    completedScratchRef.current = false;
    scratchedSetRef.current = new Set();
    setScratchedCount(0);
    setSparkleVisible(false);
    foilOverlayOpacity.setValue(1);
    tileOpacities.forEach((o) => o.setValue(1));
    tileScales.forEach((s) => s.setValue(1));
  };

  const finishScratchReveal = () => {
    if (completedScratchRef.current) return;
    completedScratchRef.current = true;
    setSparkleVisible(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    onScratchEndRef.current?.();

    Animated.parallel([
      Animated.timing(foilOverlayOpacity, {
        toValue: 0,
        duration: 340,
        useNativeDriver: true,
      }),
      ...tileScales.map((s) =>
        Animated.timing(s, {
          toValue: 0.15,
          duration: 260,
          useNativeDriver: true,
        })
      ),
    ]).start(async () => {
      setSparkleVisible(false);
      try {
        const result = await onScratchRef.current(card.id);
        if (result === false) {
          resetFoilState();
        }
      } catch {
        resetFoilState();
      }
    });
  };

  const eraseAtPoint = (x: number, y: number) => {
    if (card.status !== 'READY_TO_SCRATCH' || completedScratchRef.current) return;
    const { width, height } = padLayoutRef.current;
    if (width <= 0 || height <= 0) return;

    const col = Math.floor((x / width) * SCRATCH_COLS);
    const row = Math.floor((y / height) * SCRATCH_ROWS);

    let touchedAnyNew = false;
    for (let dc = -1; dc <= 1; dc++) {
      for (let dr = -1; dr <= 1; dr++) {
        if (Math.abs(dc) + Math.abs(dr) > 1) continue;
        const nc = col + dc;
        const nr = row + dr;
        if (nc >= 0 && nc < SCRATCH_COLS && nr >= 0 && nr < SCRATCH_ROWS) {
          const idx = nr * SCRATCH_COLS + nc;
          if (!scratchedSetRef.current.has(idx)) {
            scratchedSetRef.current.add(idx);
            touchedAnyNew = true;
            Animated.parallel([
              Animated.timing(tileOpacities[idx], {
                toValue: 0,
                duration: 150,
                useNativeDriver: true,
              }),
              Animated.timing(tileScales[idx], {
                toValue: 0.2,
                duration: 150,
                useNativeDriver: true,
              }),
            ]).start();
          }
        }
      }
    }

    if (touchedAnyNew) {
      Haptics.selectionAsync().catch(() => {});
      const count = scratchedSetRef.current.size;
      setScratchedCount(count);
      if (count >= Math.ceil(TOTAL_TILES * 0.55)) {
        finishScratchReveal();
      }
    }
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => card.status === 'READY_TO_SCRATCH',
        onStartShouldSetPanResponderCapture: () => card.status === 'READY_TO_SCRATCH',
        onMoveShouldSetPanResponder: () => card.status === 'READY_TO_SCRATCH',
        onMoveShouldSetPanResponderCapture: () => card.status === 'READY_TO_SCRATCH',
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (evt) => {
          onScratchStartRef.current?.();
          padViewRef.current?.measureInWindow((wx: number, wy: number) => {
            padWindowOriginRef.current = { x: wx, y: wy };
          });
          const origin = padWindowOriginRef.current;
          const x = origin ? evt.nativeEvent.pageX - origin.x : evt.nativeEvent.locationX;
          const y = origin ? evt.nativeEvent.pageY - origin.y : evt.nativeEvent.locationY;
          eraseAtPoint(x, y);
        },
        onPanResponderMove: (evt) => {
          const origin = padWindowOriginRef.current;
          const x = origin ? evt.nativeEvent.pageX - origin.x : evt.nativeEvent.locationX;
          const y = origin ? evt.nativeEvent.pageY - origin.y : evt.nativeEvent.locationY;
          eraseAtPoint(x, y);
        },
        onPanResponderRelease: () => {
          onScratchEndRef.current?.();
        },
        onPanResponderTerminate: () => {
          onScratchEndRef.current?.();
        },
      }),
    [card.status, card.id]
  );

  const getFooterCaption = () => {
    if (card.status === 'READY_TO_SCRATCH') {
      return 'Puzzle complete! Rub your finger over the card to reveal your reward.';
    }
    if (card.status === 'AVAILABLE') {
      return `Unlocked! Reward code ${card.rewardCode?.code || ''} is ready to redeem.`;
    }
    if (card.status === 'REDEEMED') {
      return `Redeemed on order #${card.rewardCode?.orderReference || 'N/A'}.`;
    }
    if (card.piecesUnlocked === 0) {
      return 'Place 4 orders of ₹200+ to unlock your scratch card.';
    }
    return `You're getting closer! ${remaining} more order${remaining === 1 ? '' : 's'} to unlock your scratch card.`;
  };

  const scratchPercent = Math.min(
    100,
    Math.round((scratchedCount / Math.ceil(TOTAL_TILES * 0.55)) * 100)
  );

  const shimmerTranslate = shimmerAnim.interpolate({
    inputRange: [-1, 1],
    outputRange: [-220, 380],
  });

  const piecesList: (1 | 2 | 3 | 4)[] = [1, 2, 3, 4];

  return (
    <Animated.View style={{ transform: [{ scale: cardEntrance }] }}>
      <LinearGradient
        colors={['#6D28D9', '#8B267D', '#C2410C', '#EA580C']}
        start={{ x: 0.05, y: 0 }}
        end={{ x: 0.95, y: 1 }}
        style={styles.gradientCard}
      >
        {/* Top Meta Row */}
        <View style={styles.headerRow}>
          <View style={styles.titleGroup}>
            <Image source={ZISTI_LOGO} style={styles.headerLogo} resizeMode="cover" />
            <View>
              <Text style={styles.heading}>Scratch & Win • Card #{card.cardNumber}</Text>
              <Text style={styles.minOrder}>Min order value: ₹200</Text>
            </View>
          </View>
          <View style={styles.progressPill}>
            <Text style={styles.progressPillText}>{card.piecesUnlocked}/4</Text>
          </View>
        </View>

        {/* Dark Purple Puzzle Tray */}
        <View style={styles.purpleTray}>
          {card.status === 'READY_TO_SCRATCH' ? (
            <View>
              <View
                ref={padViewRef}
                style={styles.scratchWrapper}
                onLayout={(e) => {
                  padLayoutRef.current = {
                    width: e.nativeEvent.layout.width,
                    height: e.nativeEvent.layout.height,
                  };
                  padViewRef.current?.measureInWindow((wx: number, wy: number) => {
                    padWindowOriginRef.current = { x: wx, y: wy };
                  });
                }}
                {...panResponder.panHandlers}
              >
                {/* Underneath Completed Zisti Puzzle Artwork + Reward */}
                <View style={styles.underneathReward} pointerEvents="none">
                  <Image
                    source={ZISTI_PUZZLE_ART}
                    style={styles.underneathArt}
                    resizeMode="contain"
                  />
                  <View style={styles.unlockBannerPill}>
                    <Text style={styles.underneathTitle}>FLAT ₹100 OFF</Text>
                  </View>
                </View>

                {/* Interactive Metallic Foil Tiles Layer */}
                <Animated.View
                  pointerEvents="none"
                  style={[styles.foilGridContainer, { opacity: foilOverlayOpacity }]}
                >
                  {Array.from({ length: TOTAL_TILES }).map((_, idx) => (
                    <Animated.View
                      key={idx}
                      style={[
                        styles.foilTile,
                        {
                          opacity: tileOpacities[idx],
                          transform: [{ scale: tileScales[idx] }],
                        },
                      ]}
                    />
                  ))}

                  <Animated.View
                    style={[
                      styles.shimmerStripe,
                      { transform: [{ translateX: shimmerTranslate }, { rotate: '22deg' }] },
                    ]}
                  />

                  <View style={styles.foilWatermark} pointerEvents="none">
                    <Image source={ZISTI_LOGO} style={styles.foilWatermarkLogo} resizeMode="cover" />
                    <Text style={styles.foilWatermarkTitle}>RUB TO SCRATCH</Text>
                    <Text style={styles.foilWatermarkSub}>
                      {scratchedCount === 0
                        ? 'Swipe your finger across the card'
                        : `${scratchPercent}% scratched`}
                    </Text>
                  </View>
                </Animated.View>

                {sparkleVisible && (
                  <View style={styles.sparkleOverlay} pointerEvents="none">
                    <Ionicons name="sparkles" size={44} color="#FDE047" />
                  </View>
                )}
              </View>

              <View style={styles.scratchFooterRow}>
                <Text style={styles.scratchHintText}>Scratched: {scratchPercent}%</Text>
                <TouchableOpacity onPress={finishScratchReveal} style={styles.quickRevealBtn}>
                  <Text style={styles.quickRevealText}>Reveal Now ✨</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : card.status === 'AVAILABLE' && card.rewardCode ? (
            <Animated.View
              style={[
                styles.revealedBox,
                { transform: [{ scale: revealScale }, { translateY: badgeFloat }] },
              ]}
            >
              <View style={styles.revealedHeader}>
                <View style={styles.revealedBrandRow}>
                  <Image source={ZISTI_LOGO} style={styles.smallLogo} resizeMode="cover" />
                  <Text style={styles.revealedBadge}>AVAILABLE REWARD</Text>
                </View>
                <Text style={styles.revealedValue}>
                  {formatINR(card.rewardCode.discountAmount)} OFF
                </Text>
              </View>
              <Text style={styles.revealedCode}>{card.rewardCode.code}</Text>
              <Text style={styles.revealedHint}>Single-use reward code linked to your account</Text>

              <View style={styles.revealedActions}>
                {onApplyToCart && (
                  <TouchableOpacity
                    style={styles.applyCartBtn}
                    onPress={() => onApplyToCart(card.rewardCode!.code)}
                  >
                    <Text style={styles.applyCartBtnText}>Apply in Cart</Text>
                  </TouchableOpacity>
                )}
                {onRedeem && (
                  <TouchableOpacity
                    style={styles.redeemNowBtn}
                    onPress={() => onRedeem(card.rewardCode!.code)}
                  >
                    <Text style={styles.redeemNowBtnText}>Redeem Now</Text>
                  </TouchableOpacity>
                )}
              </View>
            </Animated.View>
          ) : card.status === 'REDEEMED' && card.rewardCode ? (
            <View style={styles.redeemedBox}>
              <View style={styles.redeemedTop}>
                <View style={styles.revealedBrandRow}>
                  <Image source={ZISTI_LOGO} style={styles.smallLogo} resizeMode="cover" />
                  <Text style={styles.redeemedCode}>{card.rewardCode.code}</Text>
                </View>
                <View style={styles.usedBadge}>
                  <Text style={styles.usedBadgeText}>USED</Text>
                </View>
              </View>
              <Text style={styles.redeemedMeta}>
                Redeemed {formatINR(card.rewardCode.discountAmount)} OFF • Order #
                {card.rewardCode.orderReference}
              </Text>
            </View>
          ) : (
            /* Real 2x2 Interlocking Vector Jigsaw Cutouts with Per-Piece Pivot Origin */
            <View
              style={styles.svgBoardBox}
              onLayout={(e) => {
                const { width, height } = e.nativeEvent.layout;
                if (width > 0 && height > 0) {
                  setBoardLayout({ width, height });
                }
              }}
            >
              {piecesList.map((pieceNum) => {
                const idx = pieceNum - 1;
                const isUnlocked = pieceNum <= card.piecesUnlocked;
                const isNext = pieceNum === card.piecesUnlocked + 1;
                const pathD = JIGSAW_PATHS[pieceNum];
                const clipId = `clip-${card.id}-${pieceNum}`;
                const gradId = `locked-grad-${card.id}-${pieceNum}`;

                // Transform around THIS piece's own center instead of the whole board center
                const factor = QUADRANT_CENTER_FACTORS[pieceNum];
                const dx = boardLayout.width * factor.fx;
                const dy = boardLayout.height * factor.fy;

                const tiltDeg = pieceTilts[idx].interpolate({
                  inputRange: [-1, 0, 1],
                  outputRange: ['-5deg', '0deg', '5deg'],
                });

                const activeScale = isNext ? nextPulse : pieceScales[idx];

                return (
                  <Animated.View
                    key={`${card.id}-p${pieceNum}`}
                    pointerEvents="none"
                    style={[
                      StyleSheet.absoluteFill,
                      {
                        opacity: pieceOpacities[idx],
                        zIndex: isUnlocked ? 3 : isNext ? 2 : 1,
                        transform: [
                          { translateX: dx },
                          { translateY: dy },
                          { scale: activeScale },
                          { rotate: tiltDeg },
                          { translateX: -dx },
                          { translateY: -dy },
                        ],
                      },
                    ]}
                  >
                    <Svg width="100%" height="100%" viewBox="0 0 300 180">
                      <Defs>
                        <ClipPath id={clipId}>
                          <Path d={pathD} />
                        </ClipPath>
                        <SvgLinearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
                          <Stop offset="0" stopColor="#72607D" stopOpacity="0.9" />
                          <Stop offset="0.55" stopColor="#564561" stopOpacity="0.94" />
                          <Stop offset="1" stopColor="#453551" stopOpacity="0.96" />
                        </SvgLinearGradient>
                      </Defs>

                      {isUnlocked ? (
                        <>
                          <G clipPath={`url(#${clipId})`}>
                            <Rect x="0" y="0" width="300" height="180" fill="#FFFFFF" />
                            <SvgImage
                              x="20"
                              y="-8"
                              width="260"
                              height="196"
                              href={ZISTI_PUZZLE_ART}
                              preserveAspectRatio="xMidYMid meet"
                            />
                          </G>
                          <Path
                            d={pathD}
                            fill="none"
                            stroke="rgba(255,255,255,0.65)"
                            strokeWidth="1.2"
                          />
                        </>
                      ) : (
                        <Path
                          d={pathD}
                          fill={`url(#${gradId})`}
                          stroke={
                            isNext
                              ? 'rgba(253, 224, 71, 0.72)'
                              : 'rgba(255, 255, 255, 0.25)'
                          }
                          strokeWidth={isNext ? '1.8' : '1.1'}
                        />
                      )}
                    </Svg>
                  </Animated.View>
                );
              })}

              {/* Animated Gloss Shimmer Sweep across completed pieces */}
              {card.piecesUnlocked > 0 && (
                <View style={styles.boardShimmerClip} pointerEvents="none">
                  <Animated.View
                    style={[
                      styles.boardShimmerBar,
                      { transform: [{ translateX: shimmerTranslate }, { rotate: '20deg' }] },
                    ]}
                  />
                </View>
              )}

              {/* Pulsing Soft Glow Badge on Next Piece to Unlock */}
              {card.piecesUnlocked < 4 && (
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.nextPieceHint,
                    {
                      opacity: glowPulse,
                      left:
                        boardLayout.width *
                          (0.5 +
                            QUADRANT_CENTER_FACTORS[(card.piecesUnlocked + 1) as 1 | 2 | 3 | 4]
                              .fx) -
                        16,
                      top:
                        boardLayout.height *
                          (0.5 +
                            QUADRANT_CENTER_FACTORS[(card.piecesUnlocked + 1) as 1 | 2 | 3 | 4]
                              .fy) -
                        16,
                    },
                  ]}
                >
                  <Ionicons name="sparkles" size={16} color="#FDE047" />
                </Animated.View>
              )}

              {/* Sparkle/Confetti Burst Layer on Piece Unlock */}
              {burstCenter &&
                BURST_PARTICLES.map((p, i) => {
                  const rad = (p.angle * Math.PI) / 180;
                  const tx = burstProgress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, Math.cos(rad) * p.dist],
                  });
                  const ty = burstProgress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, Math.sin(rad) * p.dist],
                  });
                  const pOpacity = burstProgress.interpolate({
                    inputRange: [0, 0.7, 1],
                    outputRange: [1, 0.9, 0],
                  });
                  const pScale = burstProgress.interpolate({
                    inputRange: [0, 0.4, 1],
                    outputRange: [0.4, 1.2, 0.3],
                  });
                  return (
                    <Animated.View
                      key={i}
                      pointerEvents="none"
                      style={{
                        position: 'absolute',
                        left: burstCenter.x - p.size / 2,
                        top: burstCenter.y - p.size / 2,
                        width: p.size,
                        height: p.size,
                        borderRadius: p.size / 2,
                        backgroundColor: p.color,
                        opacity: pOpacity,
                        transform: [{ translateX: tx }, { translateY: ty }, { scale: pScale }],
                        zIndex: 10,
                      }}
                    />
                  );
                })}
            </View>
          )}
        </View>

        {/* Bold Centered White Caption (matching screenshot) */}
        <Text style={styles.footerCaption}>{getFooterCaption()}</Text>
      </LinearGradient>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  gradientCard: {
    borderRadius: 20,
    padding: 16,
    shadowColor: '#4C1D95',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.24,
    shadowRadius: 10,
    elevation: 5,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  headerLogo: {
    width: 38,
    height: 38,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.45)',
    marginRight: 10,
  },
  heading: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  minOrder: {
    fontSize: 11.5,
    color: 'rgba(255,255,255,0.82)',
    marginTop: 1,
    fontWeight: '600',
  },
  progressPill: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  progressPillText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
  },
  purpleTray: {
    backgroundColor: '#4A1869',
    borderRadius: 18,
    padding: 12,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  svgBoardBox: {
    width: '100%',
    aspectRatio: 300 / 180,
    position: 'relative',
  },
  boardShimmerClip: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
    borderRadius: 12,
    zIndex: 5,
  },
  boardShimmerBar: {
    position: 'absolute',
    top: -40,
    bottom: -40,
    width: 36,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  nextPieceHint: {
    position: 'absolute',
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(253, 224, 71, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 6,
  },
  footerCaption: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 22,
    marginTop: 14,
    paddingHorizontal: 8,
  },

  /* Interactive Finger-Scrub Scratch Pad */
  scratchWrapper: {
    width: '100%',
    aspectRatio: 300 / 180,
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  underneathReward: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    height: '100%',
    backgroundColor: '#FFFFFF',
  },
  underneathArt: {
    width: '72%',
    height: '72%',
  },
  unlockBannerPill: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderRadius: 10,
    marginTop: -6,
  },
  underneathTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.6,
  },
  foilGridContainer: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  foilTile: {
    width: `${100 / SCRATCH_COLS}%`,
    height: `${100 / SCRATCH_ROWS}%`,
    backgroundColor: '#6D547E',
    borderWidth: 0.5,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  shimmerStripe: {
    position: 'absolute',
    top: -40,
    bottom: -40,
    width: 44,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  foilWatermark: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
  },
  foilWatermarkLogo: {
    width: 52,
    height: 52,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.6)',
    marginBottom: 8,
  },
  foilWatermarkTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1,
  },
  foilWatermarkSub: {
    color: '#F3E8FF',
    fontSize: 11.5,
    fontWeight: '700',
    marginTop: 3,
  },
  sparkleOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.45)',
  },
  scratchFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingHorizontal: 2,
  },
  scratchHintText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#F3E8FF',
  },
  quickRevealBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  quickRevealText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },

  /* Revealed / Available / Redeemed States */
  revealedBox: {
    backgroundColor: '#F0FDF4',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    alignItems: 'center',
  },
  revealedHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    alignItems: 'center',
    marginBottom: 8,
  },
  revealedBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  smallLogo: {
    width: 24,
    height: 24,
    borderRadius: 6,
  },
  revealedBadge: {
    fontSize: 10,
    fontWeight: '800',
    color: '#15803D',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  revealedValue: {
    fontSize: 16,
    fontWeight: '900',
    color: '#15803D',
  },
  revealedCode: {
    fontSize: 24,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: 2,
    marginVertical: 4,
  },
  revealedHint: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    marginBottom: 12,
  },
  revealedActions: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  applyCartBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: COLORS.success,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  applyCartBtnText: {
    color: COLORS.successDark,
    fontSize: 13,
    fontWeight: '800',
  },
  redeemNowBtn: {
    flex: 1,
    backgroundColor: COLORS.success,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  redeemNowBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  redeemedBox: {
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  redeemedTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  redeemedCode: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textMuted,
    textDecorationLine: 'line-through',
  },
  usedBadge: {
    backgroundColor: '#E5E7EB',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  usedBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.textSecondary,
  },
  redeemedMeta: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 6,
  },
});
