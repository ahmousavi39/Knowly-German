import SettingsModal from '@/components/SettingsModal';
import { useTheme } from '@/contexts/ThemeContext';
import { CategoryKey } from '@/types/quiz';
import { Picker } from '@react-native-picker/picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

const CATEGORIES = [
  { label: 'Allgemeinwissen', value: 'general' as CategoryKey },
  { label: 'Geschichte', value: 'history' as CategoryKey },
  { label: 'Geografie', value: 'geography' as CategoryKey },
  { label: 'Wissenschaft', value: 'science' as CategoryKey },
  { label: 'Politik', value: 'politics' as CategoryKey },
  { label: 'Technologie', value: 'tech' as CategoryKey },
];

export default function HomeScreen() {
  const { theme } = useTheme();
  const router = useRouter();
  const [selectedCategory, setSelectedCategory] = useState<CategoryKey>('general');
  const [settingsVisible, setSettingsVisible] = useState(false);

  const handleStart = () => {
    router.push({
      pathname: '/quiz',
      params: { category: selectedCategory },
    });
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.text }]}>Knowly Quiz</Text>
        <TouchableOpacity
          style={[styles.settingsButton, { backgroundColor: theme.card }]}
          onPress={() => setSettingsVisible(true)}
        >
          <Text style={[styles.settingsButtonText, { color: theme.text }]}>⚙️</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.content}>
        <Text style={[styles.label, { color: theme.text }]}>Wähle eine Kategorie:</Text>
        
        <View style={[styles.pickerContainer, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Picker
            selectedValue={selectedCategory}
            onValueChange={(value) => setSelectedCategory(value)}
            style={styles.picker}
            dropdownIconColor={theme.text}
            itemStyle={{ color: theme.text }}
          >
            {CATEGORIES.map((category) => (
              <Picker.Item
                key={category.value}
                label={category.label}
                value={category.value}
              />
            ))}
          </Picker>
        </View>

        <TouchableOpacity
          style={[styles.button, styles.startButton, { backgroundColor: theme.primary }]}
          onPress={handleStart}
        >
          <Text style={[styles.buttonText, { color: theme.buttonText }]}>Quiz starten</Text>
        </TouchableOpacity>

        <View style={styles.infoContainer}>
          <Text style={[styles.infoText, { color: theme.textSecondary }]}>
            📏 Multiple Choice, Texteingabe und Wahr/Falsch-Fragen
          </Text>
          <Text style={[styles.infoText, { color: theme.textSecondary }]}>
            🎯 Fragen wiederholen sich erst nach einem Reset
          </Text>
          <Text style={[styles.infoText, { color: theme.textSecondary }]}>
            ⚙️ Nutze Einstellungen, um das Theme zu ändern oder Fortschritt zurückzusetzen
          </Text>
        </View>
      </View>

      <SettingsModal visible={settingsVisible} onClose={() => setSettingsVisible(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    flex: 1,
  },
  settingsButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
  },
  settingsButtonText: {
    fontSize: 24,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  label: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
  },
  pickerContainer: {
    borderWidth: 1,
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 30,
    minHeight: 50,
  },
  picker: {
    width: '100%',
  },
  button: {
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 16,
  },
  startButton: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  buttonText: {
    fontSize: 18,
    fontWeight: '600',
  },
  infoContainer: {
    marginTop: 40,
    padding: 20,
  },
  infoText: {
    fontSize: 14,
    marginBottom: 10,
    lineHeight: 20,
  },
});
