import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors } from '@/constants/Colors';

export interface Story {
  id: string;
  title: string;
  emoji: string;
  gradient: string[];
  isNew: boolean;
  summary: string;
  timestamp: Date;
}

interface StoryBubblesProps {
  stories: Story[];
  onStoryPress: (story: Story) => void;
}

export function StoryBubbles({ stories, onStoryPress }: StoryBubblesProps) {
  if (!stories || stories.length === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {stories.map((story) => (
          <TouchableOpacity
            key={story.id}
            onPress={() => onStoryPress(story)}
            activeOpacity={0.8}
            style={styles.storyContainer}
          >
            {/* Gradient ring for new stories */}
            {story.isNew && (
              <LinearGradient
                colors={['#7C3AED', '#EC4899', '#F59E0B']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.gradientRing}
              />
            )}

            {/* Story bubble */}
            <LinearGradient
              colors={story.gradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[
                styles.bubble,
                !story.isNew && styles.viewedBubble
              ]}
            >
              <Text style={styles.emoji}>{story.emoji}</Text>
            </LinearGradient>

            {/* Story title */}
            <Text style={styles.title} numberOfLines={1}>
              {story.title}
            </Text>

            {/* New indicator dot */}
            {story.isNew && <View style={styles.newDot} />}
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 20,
  },
  scrollContent: {
    paddingHorizontal: 16,
    gap: 16,
  },
  storyContainer: {
    alignItems: 'center',
    position: 'relative',
  },
  gradientRing: {
    position: 'absolute',
    width: 76,
    height: 76,
    borderRadius: 38,
    top: 0,
    left: 0,
  },
  bubble: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    shadowColor: 'rgba(124, 58, 237, 0.3)',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 6,
  },
  viewedBubble: {
    opacity: 0.6,
  },
  emoji: {
    fontSize: 32,
  },
  title: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: '600',
    color: Colors.text.primary,
    maxWidth: 76,
    textAlign: 'center',
  },
  newDot: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#10B981',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
});
