import { useTheme } from '@/contexts/ThemeContext';
import { storageService } from '@/services/storage';
import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Animated, Linking, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import CustomAlert, { AlertButton } from './CustomAlert';

interface SettingsModalProps {
  visible: boolean;
  onClose: () => void;
  onReset?: () => void;
}

export default function SettingsModal({ visible, onClose, onReset }: SettingsModalProps) {
  const { theme, isDark, toggleTheme } = useTheme();
  const [alertVisible, setAlertVisible] = useState(false);
  const [alertConfig, setAlertConfig] = useState<{
    title: string;
    message: string;
    buttons?: AlertButton[];
    icon?: 'info' | 'error' | 'success' | 'warning';
  }>({ title: '', message: '' });
  const [confirmResetVisible, setConfirmResetVisible] = useState(false);
  const [modalVisible, setModalVisible] = useState(visible);
  const fadeAnim = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    if (visible) {
      setModalVisible(true);
      fadeAnim.setValue(0);
      Animated.spring(fadeAnim, {
        toValue: 1,
        tension: 50,
        friction: 8,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }).start(() => {
        setModalVisible(false);
      });
    }
  }, [visible]);

  const handleClose = () => {
    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      onClose();
    });
  };

  const handleResetAll = () => {
    setAlertConfig({
      title: 'Gesamten Fortschritt zurücksetzen',
      message: 'Bist du sicher, dass du alle beantworteten Fragen und Punkte zurücksetzen möchtest? Du startest mit 10 Punkten. Dies kann nicht rückgängig gemacht werden.',
      icon: 'warning',
      buttons: [
        { text: 'Abbrechen', style: 'cancel' },
        {
          text: 'Alle zurücksetzen',
          style: 'destructive',
          onPress: async () => {
            await storageService.resetAnsweredQuestions();
            if (onReset) {
              onReset();
            }
            // Close modal first, then show success message
            handleClose();
          },
        },
      ],
    });
    setAlertVisible(true);
  };

  return (
    <Modal
      visible={modalVisible}
      animationType="none"
      transparent={true}
      onRequestClose={handleClose}
    >
      <Animated.View style={[styles.modalOverlay, { opacity: fadeAnim }]}>
        <Animated.View 
          style={[
            styles.modalContent, 
            { 
              backgroundColor: theme.background,
              transform: [{
                translateY: fadeAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [600, 0],
                })
              }]
            }
          ]}
        >
          <View style={styles.modalHeader}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>Einstellungen</Text>
            <TouchableOpacity onPress={handleClose} style={styles.closeButton}>
              <Ionicons name="close" size={28} color={theme.text} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.settingsContainer}>
            {/* Theme Toggle */}
            <View style={[styles.settingItem, { borderBottomColor: theme.border }]}>
              <View style={styles.settingInfo}>
                <Text style={[styles.settingTitle, { color: theme.text }]}>Theme</Text>
                <Text style={[styles.settingDescription, { color: theme.textSecondary }]}>
                  Zwischen dunklem und hellem Modus wechseln
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.themeToggle, { backgroundColor: theme.card }]}
                onPress={toggleTheme}
              >
                <View style={styles.themeToggleContent}>
                  <Ionicons 
                    name={isDark ? "moon" : "sunny"} 
                    size={20} 
                    color={theme.text} 
                  />
                  <Text style={[styles.themeToggleText, { color: theme.text }]}>
                    {isDark ? 'Dunkel' : 'Hell'}
                  </Text>
                </View>
              </TouchableOpacity>
            </View>

            {/* Reset All Progress */}
            <View style={[styles.settingItem, { borderBottomColor: theme.border }]}>
              <View style={styles.settingInfo}>
                <Text style={[styles.settingTitle, { color: theme.text }]}>Gesamten Fortschritt zurücksetzen</Text>
                <Text style={[styles.settingDescription, { color: theme.textSecondary }]}>
                  Alle beantworteten Fragen aus allen Kategorien löschen
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.resetButton, { backgroundColor: theme.error }]}
                onPress={handleResetAll}
              >
                <Text style={[styles.resetButtonText, { color: '#FFFFFF' }]}>Zurücksetzen</Text>
              </TouchableOpacity>
            </View>

            {/* App Info */}
            <View style={styles.infoSection}>
              <Text style={[styles.infoTitle, { color: theme.textSecondary }]}>Über</Text>
              <Text style={[styles.infoText, { color: theme.textSecondary }]}>
                Knowly App
              </Text>
              <Text style={[styles.infoText, { color: theme.textSecondary }]}>
                Version 1.0.0
              </Text>
              
              <View style={styles.linksContainer}>
                <TouchableOpacity 
                  onPress={() => Linking.openURL('https://knowly.ahmousavi.com/terms')}
                  style={styles.linkButton}
                >
                  <Text style={[styles.linkText, { color: theme.primary }]}>Nutzungsbedingungen</Text>
                  <Ionicons name="open-outline" size={16} color={theme.primary} />
                </TouchableOpacity>
                
                <TouchableOpacity 
                  onPress={() => Linking.openURL('https://knowly.ahmousavi.com/policy')}
                  style={styles.linkButton}
                >
                  <Text style={[styles.linkText, { color: theme.primary }]}>Datenschutzerklärung</Text>
                  <Ionicons name="open-outline" size={16} color={theme.primary} />
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </Animated.View>
      </Animated.View>

      {/* Custom Alert */}
      <CustomAlert
        visible={alertVisible}
        title={alertConfig.title}
        message={alertConfig.message}
        buttons={alertConfig.buttons}
        icon={alertConfig.icon}
        onClose={() => setAlertVisible(false)}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
    minHeight: '50%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E5',
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  closeButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeButtonText: {
    fontSize: 28,
    fontWeight: '300',
  },
  settingsContainer: {
    padding: 20,
  },
  settingItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 20,
    borderBottomWidth: 1,
    marginBottom: 20,
  },
  settingInfo: {
    flex: 1,
    marginRight: 16,
  },
  settingTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 4,
  },
  settingDescription: {
    fontSize: 14,
    lineHeight: 20,
  },
  themeToggle: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  themeToggleContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  themeToggleText: {
    fontSize: 16,
    fontWeight: '500',
  },
  resetButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  resetButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  infoSection: {
    marginTop: 30,
    paddingTop: 20,
  },
  infoTitle: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    marginBottom: 10,
    letterSpacing: 1,
  },
  infoText: {
    fontSize: 14,
    marginBottom: 4,
  },
  linksContainer: {
    marginTop: 20,
    marginBottom: 20,
  },
  linkButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  linkText: {
    fontSize: 12,
    fontWeight: '500',
  },
});
