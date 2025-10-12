import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Dimensions,
  Animated,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import type { Story } from './story-bubbles';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const STORY_DURATION = 5000; // 5 seconds per story

interface StoryViewerProps {
  visible: boolean;
  stories: Story[];
  initialStoryIndex: number;
  onClose: () => void;
  onStoryViewed: (storyId: string) => void;
}

export function StoryViewer({
  visible,
  stories,
  initialStoryIndex,
  onClose,
  onStoryViewed,
}: StoryViewerProps) {
  const [currentIndex, setCurrentIndex] = useState(initialStoryIndex);
  const [progress] = useState(new Animated.Value(0));

  const currentStory = stories[currentIndex];

  useEffect(() => {
    if (visible && currentStory) {
      // Mark story as viewed
      onStoryViewed(currentStory.id);

      // Reset and start progress animation
      progress.setValue(0);
      Animated.timing(progress, {
        toValue: 1,
        duration: STORY_DURATION,
        useNativeDriver: false,
      }).start(({ finished }) => {
        if (finished) {
          // Auto-advance to next story
          handleNext();
        }
      });
    }

    return () => {
      progress.stopAnimation();
    };
  }, [visible, currentIndex]);

  const handleNext = () => {
    if (currentIndex < stories.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      onClose();
    }
  };

  const handlePrevious = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  const handleTapLeft = () => {
    progress.stopAnimation();
    handlePrevious();
  };

  const handleTapRight = () => {
    progress.stopAnimation();
    handleNext();
  };

  // Swipe gesture for navigation
  const swipeGesture = Gesture.Pan()
    .onEnd((event) => {
      'worklet';
      if (event.velocityX > 500) {
        // Swipe right - previous story
        handlePrevious();
      } else if (event.velocityX < -500) {
        // Swipe left - next story
        handleNext();
      }
    });

  if (!currentStory) {
    return null;
  }

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={false}
      onRequestClose={onClose}
    >
      <GestureDetector gesture={swipeGesture}>
        <LinearGradient
          colors={currentStory.gradient}
          style={styles.container}
        >
          {/* Progress bars */}
          <View style={styles.progressContainer}>
            {stories.map((_, index) => (
              <View key={index} style={styles.progressBar}>
                <Animated.View
                  style={[
                    styles.progressFill,
                    {
                      width: progress.interpolate({
                        inputRange: [0, 1],
                        outputRange: [
                          index === currentIndex ? '0%' : index < currentIndex ? '100%' : '0%',
                          index === currentIndex ? '100%' : index < currentIndex ? '100%' : '0%',
                        ],
                      }),
                    },
                  ]}
                />
              </View>
            ))}
          </View>

          {/* Close button */}
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <Ionicons name="close" size={28} color="#FFFFFF" />
          </TouchableOpacity>

          {/* Story content */}
          <View style={styles.content}>
            {/* Emoji */}
            <Text style={styles.emoji}>{currentStory.emoji}</Text>

            {/* Title */}
            <Text style={styles.title}>{currentStory.title}</Text>

            {/* Summary */}
            <Text style={styles.summary}>{currentStory.summary}</Text>

            {/* Timestamp */}
            <Text style={styles.timestamp}>
              {formatTimestamp(currentStory.timestamp)}
            </Text>
          </View>

          {/* Tap zones for navigation */}
          <View style={styles.tapZones}>
            <TouchableOpacity
              style={styles.tapZoneLeft}
              onPress={handleTapLeft}
              activeOpacity={1}
            />
            <TouchableOpacity
              style={styles.tapZoneRight}
              onPress={handleTapRight}
              activeOpacity={1}
            />
          </View>

          {/* Navigation hints */}
          <View style={styles.navigationHints}>
            {currentIndex > 0 && (
              <View style={styles.hintLeft}>
                <Ionicons name="chevron-back" size={20} color="rgba(255,255,255,0.6)" />
              </View>
            )}
            {currentIndex < stories.length - 1 && (
              <View style={styles.hintRight}>
                <Ionicons name="chevron-forward" size={20} color="rgba(255,255,255,0.6)" />
              </View>
            )}
          </View>
        </LinearGradient>
      </GestureDetector>
    </Modal>
  );
}

function formatTimestamp(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));

  if (diffHours < 1) {
    return 'Just now';
  } else if (diffHours < 24) {
    return `${diffHours}h ago`;
  } else {
    return `${Math.floor(diffHours / 24)}d ago`;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
  },
  progressContainer: {
    flexDirection: 'row',
    paddingHorizontal: 8,
    paddingTop: 50,
    gap: 4,
  },
  progressBar: {
    flex: 1,
    height: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: 1.5,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 1.5,
  },
  closeButton: {
    position: 'absolute',
    top: 50,
    right: 16,
    zIndex: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  emoji: {
    fontSize: 80,
    marginBottom: 24,
  },
  title: {
    fontSize: 32,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 16,
    textShadowColor: 'rgba(0, 0, 0, 0.3)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  summary: {
    fontSize: 18,
    fontWeight: '500',
    color: '#FFFFFF',
    textAlign: 'center',
    lineHeight: 26,
    marginBottom: 24,
    textShadowColor: 'rgba(0, 0, 0, 0.3)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  timestamp: {
    fontSize: 14,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.8)',
    textAlign: 'center',
  },
  tapZones: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
  },
  tapZoneLeft: {
    flex: 1,
  },
  tapZoneRight: {
    flex: 1,
  },
  navigationHints: {
    position: 'absolute',
    bottom: 40,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    pointerEvents: 'none',
  },
  hintLeft: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hintRight: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
