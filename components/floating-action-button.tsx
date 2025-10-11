import React, { useState } from 'react';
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

interface FABProps {
  onConnectBank?: () => void;
  onUploadDocument?: (file: any) => void;
}

export function FloatingActionButton({ onConnectBank, onUploadDocument }: FABProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [rotateAnim] = useState(new Animated.Value(0));
  const [menuAnim] = useState(new Animated.Value(0));

  const toggleMenu = () => {
    const toValue = isExpanded ? 0 : 1;

    Animated.parallel([
      Animated.spring(rotateAnim, {
        toValue,
        useNativeDriver: true,
        tension: 50,
        friction: 7,
      }),
      Animated.spring(menuAnim, {
        toValue,
        useNativeDriver: true,
        tension: 50,
        friction: 7,
      }),
    ]).start();

    setIsExpanded(!isExpanded);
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

  const rotation = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '45deg'],
  });

  const menuScale = menuAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  const menuOpacity = menuAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0, 0, 1],
  });

  return (
    <>
      {/* Backdrop */}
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
                transform: [{ scale: menuScale }],
                opacity: menuOpacity,
              },
            ]}
          >
            {/* Connect Bank Option */}
            <TouchableOpacity
              style={styles.menuItem}
              onPress={handleConnectBank}
              activeOpacity={0.8}
            >
              <View style={styles.menuIconContainer}>
                <Ionicons name="business" size={24} color="#805AD5" />
              </View>
              <Text style={styles.menuLabel}>Connect Bank</Text>
            </TouchableOpacity>

            {/* Upload Document Option */}
            <TouchableOpacity
              style={[styles.menuItem, styles.menuItemSpacing]}
              onPress={handleUploadDocument}
              activeOpacity={0.8}
            >
              <View style={styles.menuIconContainer}>
                <Ionicons name="document-text" size={24} color="#4FFFB0" />
              </View>
              <Text style={styles.menuLabel}>Upload Document</Text>
            </TouchableOpacity>
          </Animated.View>
        )}

        {/* Main FAB Button */}
        <TouchableOpacity
          style={styles.fab}
          onPress={toggleMenu}
          activeOpacity={0.8}
        >
          <Animated.View style={{ transform: [{ rotate: rotation }] }}>
            <Ionicons name="add" size={32} color="#1A1A1A" />
          </Animated.View>
        </TouchableOpacity>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(107, 70, 193, 0.2)',
    zIndex: 998,
  },
  container: {
    position: 'absolute',
    bottom: Platform.select({ web: 30, default: 90 }),
    right: 20,
    alignItems: 'flex-end',
    zIndex: 999,
  },
  menuContainer: {
    marginBottom: 20,
    alignItems: 'flex-end',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(249, 247, 255, 0.95)',
    borderRadius: 24,
    paddingVertical: 14,
    paddingHorizontal: 20,
    shadowColor: '#6B46C1',
    shadowOffset: {
      width: 0,
      height: 6,
    },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 8,
  },
  menuItemSpacing: {
    marginTop: 14,
  },
  menuIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(139, 92, 246, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  menuLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1A1A1A',
    letterSpacing: -0.3,
  },
  fab: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#4FFFB0',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#4FFFB0',
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 12,
  },
});
