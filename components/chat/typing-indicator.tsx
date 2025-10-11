import React, { useEffect, useState } from 'react';
import { View, Text, Animated, StyleSheet } from 'react-native';
import { IconSymbol } from '@/components/ui/icon-symbol';

const colors = {
  accent: '#10B981',
  gray100: '#F3F4F6',
  muted: '#64748B',
  white: '#FFFFFF',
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
  },
  bubble: {
    backgroundColor: colors.gray100,
    borderRadius: 16,
    borderBottomLeftRadius: 6,
    paddingHorizontal: 16,
    paddingVertical: 12,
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