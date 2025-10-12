import React, { useEffect, useState } from 'react';
import { View, Text, Animated, StyleSheet } from 'react-native';
import { IconSymbol } from '@/components/ui/icon-symbol';

const colors = {
  accent: '#a855f7', // purple-500
  gray100: '#efe1ff', // purple-100
  muted: '#8c52bd', // sidebar-text-muted
  white: '#ffffff',
};

export function TypingIndicator() {
  const [opacity] = useState(new Animated.Value(0.3));

  useEffect(() => {
    const animate = () => {
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.3,
          duration: 600,
          useNativeDriver: true,
        }),
      ]).start(() => animate());
    };
    animate();
  }, [opacity]);

  return (
    <View style={styles.container}>
      <View style={styles.avatar}>
        <IconSymbol name="chart.line.uptrend.xyaxis" size={16} color="white" />
      </View>
      <View style={styles.bubble}>
        <View style={styles.typingContent}>
          <Text style={styles.typingText}>AI is typing</Text>
          <Animated.View style={[styles.dotsContainer, { opacity }]}>
            <View style={styles.dot} />
            <View style={styles.dot} />
            <View style={styles.dot} />
          </Animated.View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    marginBottom: 16,
  },
  avatar: {
    width: 32,
    height: 32,
    backgroundColor: colors.accent,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    marginTop: 4,
    shadowColor: colors.accent,
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  bubble: {
    backgroundColor: colors.white,
    borderRadius: 18,
    borderBottomLeftRadius: 4,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: colors.gray100,
    shadowColor: colors.accent,
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  typingContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  typingText: {
    color: colors.muted,
    fontWeight: '500',
    marginRight: 8,
    fontSize: 14,
  },
  dotsContainer: {
    flexDirection: 'row',
  },
  dot: {
    width: 6,
    height: 6,
    backgroundColor: colors.muted,
    borderRadius: 3,
    marginHorizontal: 2,
  },
});