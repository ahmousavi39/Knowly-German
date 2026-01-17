import { useTheme } from '@/contexts/ThemeContext';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export interface AlertButton {
  text: string;
  onPress?: () => void;
  style?: 'default' | 'cancel' | 'destructive';
}

interface CustomAlertProps {
  visible: boolean;
  title: string;
  message: string;
  buttons?: AlertButton[];
  icon?: 'info' | 'error' | 'success' | 'warning';
  onClose: () => void;
}

export default function CustomAlert({
  visible,
  title,
  message,
  buttons = [{ text: 'OK' }],
  icon = 'info',
  onClose,
}: CustomAlertProps) {
  const { theme } = useTheme();

  const getIconConfig = () => {
    switch (icon) {
      case 'success':
        return { name: 'checkmark-circle' as const, color: theme.success };
      case 'error':
        return { name: 'close-circle' as const, color: theme.error };
      case 'warning':
        return { name: 'warning' as const, color: theme.error };
      default:
        return { name: 'information-circle' as const, color: theme.primary };
    }
  };

  const iconConfig = getIconConfig();

  const handleButtonPress = (button: AlertButton) => {
    if (button.onPress) {
      button.onPress();
    }
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={[styles.alertContainer, { backgroundColor: theme.card }]}>
          <View style={styles.iconContainer}>
            <Ionicons name={iconConfig.name} size={48} color={iconConfig.color} />
          </View>

          <Text style={[styles.title, { color: theme.text }]}>{title}</Text>

          <ScrollView style={styles.messageContainer} showsVerticalScrollIndicator={false}>
            <Text style={[styles.message, { color: theme.textSecondary }]}>{message}</Text>
          </ScrollView>

          <View style={styles.buttonsContainer}>
            {buttons.map((button, index) => (
              <TouchableOpacity
                key={index}
                style={[
                  styles.button,
                  {
                    backgroundColor:
                      button.style === 'destructive'
                        ? theme.error
                        : button.style === 'cancel'
                        ? theme.card
                        : theme.primary,
                    borderWidth: button.style === 'cancel' ? 2 : 0,
                    borderColor: button.style === 'cancel' ? theme.border : 'transparent',
                  },
                  buttons.length > 1 && index < buttons.length - 1 && styles.buttonMargin,
                ]}
                onPress={() => handleButtonPress(button)}
              >
                <Text
                  style={[
                    styles.buttonText,
                    {
                      color:
                        button.style === 'cancel'
                          ? theme.text
                          : theme.buttonText,
                      fontWeight: button.style === 'destructive' ? 'bold' : '600',
                    },
                  ]}
                >
                  {button.text}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  alertContainer: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 20,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 10,
  },
  iconContainer: {
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 12,
  },
  messageContainer: {
    maxHeight: 300,
    marginBottom: 20,
  },
  message: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  buttonsContainer: {
    gap: 12,
  },
  button: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: 'center',
  },
  buttonMargin: {
    marginBottom: 0,
  },
  buttonText: {
    fontSize: 16,
  },
});
