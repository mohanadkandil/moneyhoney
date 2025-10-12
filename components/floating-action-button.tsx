import React, { useState, useRef } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Text,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { Colors } from '@/constants/Colors';

interface FABProps {
  onConnectBank?: () => void;
  onUploadDocument?: (file: any) => void;
}

export function FloatingActionButton({ onConnectBank, onUploadDocument }: FABProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isPressed, setIsPressed] = useState(false);
  const rotateAnim = useRef(new Animated.Value(0)).current;
  const menuAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const scrimAnim = useRef(new Animated.Value(0)).current;

  const toggleMenu = () => {
    const toValue = isExpanded ? 0 : 1;

    Animated.parallel([
      // Rotate "+" to "×" (45deg rotation)
      Animated.spring(rotateAnim, {
        toValue,
        useNativeDriver: true,
        tension: 50,
        friction: 7,
      }),
      // Menu slide up animation
      Animated.spring(menuAnim, {
        toValue,
        useNativeDriver: true,
        tension: 50,
        friction: 7,
      }),
      // Scrim fade in/out
      Animated.timing(scrimAnim, {
        toValue,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start();

    setIsExpanded(!isExpanded);
  };

  const handlePressIn = () => {
    setIsPressed(true);
    Animated.spring(scaleAnim, {
      toValue: 0.96,
      useNativeDriver: true,
      tension: 300,
      friction: 10,
    }).start();
  };

  const handlePressOut = () => {
    setIsPressed(false);
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      tension: 300,
      friction: 10,
    }).start();
  };

  const handleUploadDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'text/csv'],
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets[0]) {
        onUploadDocument?.(result.assets[0]);
        toggleMenu();
      }
    } catch (error) {
      console.error('Error picking document:', error);
    }
  };

  const handleConnectBank = () => {
    onConnectBank?.();
    toggleMenu();
  };

  // Rotate "+" to "×" (45deg rotation transforms + into ×)
  const rotation = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '45deg'],
  });

  const menuTranslateY = menuAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [20, 0],
  });

  const menuOpacity = menuAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0, 0, 1],
  });

  return (
    <>
      {/* Scrim Overlay */}
      {isExpanded && (
        <Animated.View
          style={[
            styles.scrim,
            {
              opacity: scrimAnim,
            },
          ]}
          pointerEvents="none"
        />
      )}

      {/* Backdrop for closing menu */}
      {isExpanded && (
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={toggleMenu}
        />
      )}

      <View style={styles.container}>
        {/* Menu Items */}
        {isExpanded && (
          <Animated.View
            style={[
              styles.menuContainer,
              {
                transform: [{ translateY: menuTranslateY }],
                opacity: menuOpacity,
              },
            ]}
          >
            {/* Connect Bank Option */}
            <TouchableOpacity
              style={[styles.menuItem, styles.menuItemHover]}
              onPress={handleConnectBank}
              activeOpacity={0.9}
            >
              <View style={[styles.menuIconBubble, { backgroundColor: '#06B6D4' }]}>
                <Ionicons name="business" size={18} color="#FFFFFF" />
              </View>
              <Text style={styles.menuLabel}>Connect Bank</Text>
            </TouchableOpacity>

            {/* Upload Document Option */}
            <TouchableOpacity
              style={[styles.menuItem, styles.menuItemSpacing, styles.menuItemHover]}
              onPress={handleUploadDocument}
              activeOpacity={0.9}
            >
              <View style={[styles.menuIconBubble, { backgroundColor: '#10B981' }]}>
                <Ionicons name="document-text" size={18} color="#FFFFFF" />
              </View>
              <Text style={styles.menuLabel}>Upload Document</Text>
            </TouchableOpacity>
          </Animated.View>
        )}

        {/* Main FAB Button */}
        <TouchableOpacity
          style={[
            styles.fab,
            isPressed && styles.fabPressed,
          ]}
          onPress={toggleMenu}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          activeOpacity={1}
        >
          <Animated.View
            style={{
              transform: [
                { rotate: rotation },
                { scale: scaleAnim },
              ],
            }}
          >
            <Ionicons name="add" size={24} color="#FFFFFF" />
          </Animated.View>
        </TouchableOpacity>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  // Scrim overlay (dim background)
  scrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(20, 16, 32, 0.25)',
    zIndex: 997,
  },
  // Backdrop for closing menu
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'transparent',
    zIndex: 998,
  },
  // Container positioned at bottom-right
  container: {
    position: 'absolute',
    bottom: Platform.select({ web: 16, default: 90 }),
    right: 16,
    alignItems: 'flex-end',
    zIndex: 999,
  },
  // Menu container
  menuContainer: {
    marginBottom: 16,
    alignItems: 'flex-end',
    gap: 12,
  },
  // Menu item styling
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    paddingHorizontal: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 12, // rounded-xl
    borderWidth: 1,
    borderColor: 'rgba(124, 58, 237, 0.10)',
    shadowColor: 'rgba(17, 12, 34, 0.08)',
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 1,
    shadowRadius: 24,
    elevation: 8,
  },
  menuItemHover: {
    // Hover state can be handled with activeOpacity
  },
  menuItemSpacing: {
    // Gap is handled by menuContainer gap property
  },
  // Icon bubble (32px circle)
  menuIconBubble: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  // Menu label typography
  menuLabel: {
    fontSize: 15,
    fontWeight: '500',
    color: Colors.text.primary,
    letterSpacing: -0.2,
  },
  // FAB button (56px)
  fab: {
    width: 56,
    height: 56,
    borderRadius: 9999, // Full radius
    backgroundColor: Colors.primary[500], // #7C3AED
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: 'rgba(124, 58, 237, 0.35)',
    shadowOffset: {
      width: 0,
      height: 10,
    },
    shadowOpacity: 1,
    shadowRadius: 24,
    elevation: 12,
  },
  // FAB pressed state (hover color)
  fabPressed: {
    backgroundColor: Colors.primary[600], // #6D28D9
  },
});
