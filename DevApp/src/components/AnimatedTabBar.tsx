// src/components/AnimatedTabBar.tsx
import React, { useState, useEffect, useRef } from 'react';
import { View, TouchableOpacity, StyleSheet, LayoutChangeEvent, Keyboard, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { COLORS } from '../constants/theme';

interface TabRoute {
  key: string;
  name: string;
  params?: object;
}

interface CustomTabBarProps {
  state: {
    index: number;
    routes: TabRoute[];
  };
  descriptors: Record<
    string,
    {
      options: {
        title?: string;
        tabBarLabel?: unknown;
      };
    }
  >;
  navigateToTab?: (routeKey: string) => void;
  emitter?: {
    emit: (event: {
      type: 'tabPress' | 'tabLongPress';
      target?: string;
      canPreventDefault?: boolean;
    }) => unknown;
  };
  navigation?: {
    emit: (event: { type: string; target?: string; canPreventDefault?: boolean }) => {
      defaultPrevented?: boolean;
    };
    navigate: (name: string, params?: object) => void;
  };
}

const TAB_ICONS: Record<
  string,
  { active: keyof typeof Ionicons.glyphMap; inactive: keyof typeof Ionicons.glyphMap; label: string }
> = {
  index: { active: 'grid', inactive: 'grid-outline', label: 'Genel' },
  steam: { active: 'logo-steam', inactive: 'logo-steam', label: 'Steam' },
  telemetry: { active: 'pulse', inactive: 'pulse-outline', label: 'Telemetri' },
  copilot: { active: 'sparkles', inactive: 'sparkles-outline', label: 'Copilot' },
  more: { active: 'options', inactive: 'options-outline', label: 'Araçlar' },
};

const BUBBLE_SIZE = 48;
const DOME_WIDTH = 72;

interface TabItemProps {
  routeName: string;
  label: string;
  isFocused: boolean;
  onPress: () => void;
  onLongPress: () => void;
}

function AnimatedTabItem({ routeName, label, isFocused, onPress, onLongPress }: TabItemProps) {
  const iconConfig = TAB_ICONS[routeName] || {
    active: 'ellipse',
    inactive: 'ellipse-outline',
    label,
  };

  const progress = useSharedValue(isFocused ? 1 : 0);

  useEffect(() => {
    progress.value = withSpring(isFocused ? 1 : 0, {
      damping: 16,
      stiffness: 190,
      mass: 0.75,
    });
  }, [isFocused, progress]);

  const iconAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: progress.value * -15 },
      { scale: 1 + progress.value * 0.1 },
    ],
  }));

  const labelAnimatedStyle = useAnimatedStyle(() => ({
    opacity: withTiming(isFocused ? 1 : 0.58, { duration: 180 }),
    transform: [{ translateY: progress.value * 2 }],
  }));

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityState={isFocused ? { selected: true } : {}}
      onPress={onPress}
      onLongPress={onLongPress}
      activeOpacity={0.85}
      style={styles.tabBtn}
    >
      <Animated.View style={[styles.iconContainer, iconAnimatedStyle]}>
        <Ionicons
          name={isFocused ? iconConfig.active : iconConfig.inactive}
          size={21}
          color={isFocused ? '#FFFFFF' : COLORS.textMuted}
        />
      </Animated.View>
      <Animated.Text
        style={[
          styles.tabLabel,
          isFocused && styles.tabLabelActive,
          labelAnimatedStyle,
        ]}
        numberOfLines={1}
      >
        {iconConfig.label}
      </Animated.Text>
    </TouchableOpacity>
  );
}

export default function AnimatedTabBar({
  state,
  descriptors,
  navigateToTab,
  emitter,
  navigation,
}: CustomTabBarProps) {
  const insets = useSafeAreaInsets();
  const [barWidth, setBarWidth] = useState(0);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const initializedRef = useRef(false);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const showSub = Keyboard.addListener('keyboardDidShow', () => setIsKeyboardVisible(true));
    const hideSub = Keyboard.addListener('keyboardDidHide', () => setIsKeyboardVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const tabCount = state.routes.length;
  const tabWidth = barWidth > 0 ? barWidth / tabCount : 0;

  const translateX = useSharedValue(0);

  useEffect(() => {
    if (tabWidth <= 0) return;
    const target = state.index * tabWidth;
    if (!initializedRef.current) {
      initializedRef.current = true;
      translateX.value = target;
      return;
    }
    translateX.value = withSpring(target, {
      damping: 18,
      stiffness: 175,
      mass: 0.85,
    });
  }, [state.index, tabWidth, translateX]);

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && w !== barWidth) {
      setBarWidth(w);
    }
  };

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  if (isKeyboardVisible) {
    return null;
  }

  return (
    <View style={[styles.wrapper, { paddingBottom: Math.max(8, insets.bottom) }]}>
      <View style={styles.barContainer} onLayout={handleLayout}>
        {/* Kayan kavisli tepecik ve yüzen aktif baloncuk */}
        {tabWidth > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.floatingIndicatorSlot,
              { width: tabWidth },
              indicatorStyle,
            ]}
          >
            <View style={styles.curvedDome} />
            <View style={styles.activeBubble} />
          </Animated.View>
        )}

        {/* Sekme butonları */}
        <View style={styles.tabsRow}>
          {state.routes.map((route, index) => {
            const descriptor = descriptors[route.key];
            const options = descriptor?.options || {};
            const label =
              typeof options.tabBarLabel === 'string'
                ? options.tabBarLabel
                : options.title || route.name;
            const isFocused = state.index === index;

            const onPress = () => {
              const event = emitter
                ? emitter.emit({
                    type: 'tabPress',
                    target: route.key,
                    canPreventDefault: true,
                  })
                : navigation?.emit({
                    type: 'tabPress',
                    target: route.key,
                    canPreventDefault: true,
                  });

              const prevented = Boolean(
                (event as { defaultPrevented?: boolean } | undefined)?.defaultPrevented
              );

              if (!isFocused && !prevented) {
                if (navigateToTab) {
                  navigateToTab(route.key);
                } else {
                  navigation?.navigate(route.name, route.params);
                }
              }
            };

            const onLongPress = () => {
              if (emitter) {
                emitter.emit({
                  type: 'tabLongPress',
                  target: route.key,
                });
              } else {
                navigation?.emit({
                  type: 'tabLongPress',
                  target: route.key,
                });
              }
            };

            return (
              <AnimatedTabItem
                key={route.key}
                routeName={route.name}
                label={label}
                isFocused={isFocused}
                onPress={onPress}
                onLongPress={onLongPress}
              />
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: COLORS.bgCard,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
    paddingTop: 4,
  },
  barContainer: {
    height: 58,
    position: 'relative',
    justifyContent: 'center',
  },
  floatingIndicatorSlot: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    zIndex: 1,
  },
  curvedDome: {
    position: 'absolute',
    top: -22,
    width: DOME_WIDTH,
    height: 36,
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    backgroundColor: COLORS.bgCard,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  activeBubble: {
    position: 'absolute',
    top: -14,
    width: BUBBLE_SIZE,
    height: BUBBLE_SIZE,
    borderRadius: BUBBLE_SIZE / 2,
    backgroundColor: COLORS.accent,
    shadowColor: COLORS.accent,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 8,
  },
  tabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: '100%',
    zIndex: 2,
  },
  tabBtn: {
    flex: 1,
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 6,
  },
  iconContainer: {
    width: 34,
    height: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '600',
    marginTop: 2,
  },
  tabLabelActive: {
    color: COLORS.accent,
    fontWeight: '700',
  },
});
