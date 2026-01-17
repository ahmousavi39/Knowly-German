import CustomAlert, { AlertButton } from '@/components/CustomAlert';
import SettingsModal from '@/components/SettingsModal';
import { useTheme } from '@/contexts/ThemeContext';
import { storageService } from '@/services/storage';
import { CategoryKey } from '@/types/quiz';
import { Ionicons } from '@expo/vector-icons';
import { Picker } from '@react-native-picker/picker';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

const CATEGORIES = [
  { label: 'Alle Kategorien', value: 'all' as CategoryKey },
  { label: 'Allgemeinwissen', value: 'general' as CategoryKey },
  { label: 'Geschichte', value: 'history' as CategoryKey },
  { label: 'Geografie', value: 'geography' as CategoryKey },
  { label: 'Wissenschaft', value: 'science' as CategoryKey },
  { label: 'Politik', value: 'politics' as CategoryKey },
  { label: 'Technologie', value: 'tech' as CategoryKey },
];

export default function HomeScreen() {
  const { theme, isDark } = useTheme();
  const router = useRouter();
  const [selectedCategory, setSelectedCategory] = useState<CategoryKey>('all');
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [points, setPoints] = useState(0);
  const [userLevel, setUserLevel] = useState(1);
  const [availablePoints, setAvailablePoints] = useState(0);
  const [nextLevelPoints, setNextLevelPoints] = useState<number | null>(null);
  const [hours, setHours] = useState(0);
  const [minutes, setMinutes] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [alertVisible, setAlertVisible] = useState(false);
  const [alertConfig, setAlertConfig] = useState<{
    title: string;
    message: string;
    buttons?: AlertButton[];
    icon?: 'info' | 'error' | 'success' | 'warning';
  }>({ title: '', message: '' });

  useEffect(() => {
    loadPoints();
    
    // Update timer every second
    const interval = setInterval(async () => {
      const timeMs = await storageService.getTimeUntilNextRefresh();
      
      // If time is up, reload points to get the new bonus
      if (timeMs === 0) {
        const newPoints = await storageService.checkAndApplyHourlyPoints();
        setPoints(newPoints);
      }
      
      const h = Math.floor(timeMs / 3600000);
      const m = Math.floor((timeMs % 3600000) / 60000);
      const s = Math.floor((timeMs % 60000) / 1000);
      setHours(h);
      setMinutes(m);
      setSeconds(s);
    }, 1000);
    
    return () => clearInterval(interval);
  }, []);

  // Reload points when screen comes into focus (e.g., returning from quiz)
  useFocusEffect(
    React.useCallback(() => {
      loadPoints();
    }, [])
  );

  const loadPoints = async () => {
    const currentPoints = await storageService.checkAndApplyHourlyPoints();
    setPoints(currentPoints);
    
    const level = await storageService.getUserLevel();
    setUserLevel(level);
    
    const available = await storageService.getAvailablePoints();
    setAvailablePoints(available);
    
    const nextLevel = await storageService.getPointsForNextLevel();
    setNextLevelPoints(nextLevel);
    
    await updateTimeUntilRefresh();
  };

  const updateTimeUntilRefresh = async () => {
    const timeMs = await storageService.getTimeUntilNextRefresh();
    const h = Math.floor(timeMs / 3600000);
    const m = Math.floor((timeMs % 3600000) / 60000);
    const s = Math.floor((timeMs % 60000) / 1000);
    setHours(h);
    setMinutes(m);
    setSeconds(s);
  };

  const handleStart = () => {
    if (availablePoints <= 0) {
      const timeStr = hours > 0 ? `${hours}h ${minutes}m ${seconds}s` : `${minutes}m ${seconds}s`;
      setAlertConfig({
        title: 'Wie Punkte funktionieren',
        message:
          `Du brauchst mindestens 1 verfügbaren Punkt zum Spielen!\n\n` +
          `Punkte verdienen:\n` +
          `• Richtige Multiple-Choice: +10 Pkt\n` +
          `• Richtige Textantwort: +15 Pkt\n` +
          `• Richtige Wahr/Falsch: +5 Pkt\n\n` +
          `Falsche Antworten verlieren Punkte:\n` +
          `• Falsche Multiple-Choice: -4 Pkt\n` +
          `• Falsche Textantwort: -3 Pkt\n` +
          `• Falsche Wahr/Falsch: -5 Pkt\n\n` +
          `Punktregeneration:\n` +
          `Wenn deine Punkte 0 oder darunter erreichen, erhältst du automatisch +2 Punkte jede Stunde.\n` +
          `Nächster Bonus in ${timeStr}.`,
        icon: 'info',
        buttons: [{ text: 'Verstanden!' }],
      });
      setAlertVisible(true);
      return;
    }
    router.push({
      pathname: '/quiz',
      params: { category: selectedCategory },
    });
  };

  const handleRepeatCategory = () => {
    if (availablePoints <= 0) {
      const timeStr = hours > 0 ? `${hours}h ${minutes}m ${seconds}s` : `${minutes}m ${seconds}s`;
      setAlertConfig({
        title: 'Nicht genug Punkte',
        message: `Du brauchst mindestens 1 verfügbaren Punkt zum Spielen. Wenn verfügbare Punkte 0 oder darunter erreichen, erhältst du +2 Punkte jede Stunde.\n\nNächster Bonus in ${timeStr}.`,
        icon: 'warning',
        buttons: [{ text: 'OK' }],
      });
      setAlertVisible(true);
      return;
    }
    router.push({
      pathname: '/quiz',
      params: { category: selectedCategory, repeatMode: 'true' },
    });
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={[styles.header, { borderBottomWidth: 1, borderBottomColor: theme.border }]}>
        <Text style={[styles.title, { color: theme.text }]}>Knowly</Text>
        <TouchableOpacity
          style={[styles.settingsButton, { backgroundColor: theme.card }]}
          onPress={() => setSettingsVisible(true)}
        >
          <Ionicons name="settings-sharp" size={24} color={theme.text} />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        <View style={[styles.pointsDisplay, { backgroundColor: theme.pointsCard }]}>
          <View style={styles.pointsRow}>
            <View style={[styles.pointsColumn, { borderRightWidth: 1, borderRightColor: theme.border }]}>
              <View style={[styles.levelBadge, { borderBottomWidth: 1, borderBottomColor: theme.border, paddingBottom: 12, width: '100%' }]}>
                <Text style={[styles.levelLabel, { color: theme.textSecondary }]}>Level</Text>
                <Text style={[styles.levelValue, { color: theme.primary }]}>{userLevel}</Text>
              </View>
              <View style={styles.pointsColumnInner}>
                <Text style={[styles.pointsLabel, { color: theme.textSecondary }]}>Gesamtpunkte</Text>
                <Text style={[styles.pointsValue, { color: theme.text }]}>
                  {points}
                </Text>
              </View>
            </View>
            <View style={styles.pointsColumn}>
              <View style={[{ borderBottomWidth: 1, borderBottomColor: theme.border, paddingBottom: 12, width: '100%', alignItems: 'center' }]}>
                {nextLevelPoints !== null ? (
                  <View style={styles.nextLevelInfo}>
                    <Text style={[styles.nextLevelText, { color: theme.textSecondary }]}>
                      Nächstes Level bei
                    </Text>
                    <Text style={[styles.nextLevelValue, { color: theme.primary }]}>
                      {nextLevelPoints} p
                    </Text>
                  </View>
                ) : (
                  <View style={styles.nextLevelInfo}>
                    <Text style={[styles.nextLevelText, { color: theme.textSecondary }]}>
                      Status
                    </Text>
                    <Text style={[styles.maxLevelText, { color: theme.success }]}>Max Level!</Text>
                  </View>
                )}
              </View>
              <View style={styles.pointsColumnInner}>
                <Text style={[styles.pointsLabel, { color: theme.textSecondary }]}>Verfügbar</Text>
                <Text style={[styles.pointsValue, { color: availablePoints > 0 ? theme.success : theme.error }]}>
                  {availablePoints}
                </Text>
              </View>
            </View>
          </View>

          {availablePoints <= 0 && (
            <View style={styles.timerContainer}>
              <View style={styles.timerLabelContainer}>
                {/* <Ionicons name="time" size={20} color={theme.textSecondary} /> */}
                <Text style={[styles.timerLabel, { color: theme.textSecondary }]}>
                  Nächste <Text style={[styles.timerLabelPoints, { color: theme.success }]}>+2 Punkte</Text>
                </Text>
              </View>
              <View style={styles.timeBoxesContainer}>
                {hours > 0 && (
                  <>
                    <View style={[styles.timeBox, { backgroundColor: theme.background, borderColor: theme.primary }]}>
                      <Text style={[styles.timeValue, { color: theme.primary }]}>{String(hours).padStart(2, '0')}</Text>
                      <Text style={[styles.timeLabel, { color: theme.textSecondary }]}>STD</Text>
                    </View>
                    <Text style={[styles.timeSeparator, { color: theme.primary }]}>:</Text>
                  </>
                )}
                <View style={[styles.timeBox, { backgroundColor: theme.background, borderColor: theme.primary }]}>
                  <Text style={[styles.timeValue, { color: theme.primary }]}>{String(minutes).padStart(2, '0')}</Text>
                  <Text style={[styles.timeLabel, { color: theme.textSecondary }]}>MIN</Text>
                </View>
                <Text style={[styles.timeSeparator, { color: theme.primary }]}>:</Text>
                <View style={[styles.timeBox, { backgroundColor: theme.background, borderColor: theme.primary }]}>
                  <Text style={[styles.timeValue, { color: theme.primary }]}>{String(seconds).padStart(2, '0')}</Text>
                  <Text style={[styles.timeLabel, { color: theme.textSecondary }]}>SEK</Text>
                </View>
              </View>
            </View>
          )}
        </View>

        <Text style={[styles.label, { color: theme.text }]}>Wähle eine Kategorie:</Text>
        
        <View style={[styles.pickerContainer, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Picker
            selectedValue={selectedCategory}
            onValueChange={(value) => setSelectedCategory(value)}
            style={[styles.picker, { color: theme.text, backgroundColor: theme.card }]}
            dropdownIconColor={theme.text}
            enabled={true}
            itemStyle={{ color: theme.text }}
          >
            {CATEGORIES.map((category) => (
              <Picker.Item
                key={category.value}
                label={category.label}
                value={category.value}
                color={Platform.OS === 'ios' ? theme.text : undefined}
                style={{ color: theme.text }}
              />
            ))}
          </Picker>
        </View>

        <TouchableOpacity
          style={[
            styles.button, 
            styles.startButton, 
            { 
              backgroundColor: theme.primary,
              opacity: availablePoints <= 0 ? 0.5 : 1,
            }
          ]}
          onPress={handleStart}
        >
          <Text style={[styles.buttonText, { color: theme.buttonText }]}>Quiz starten</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.button, 
            styles.repeatButton, 
            { 
              backgroundColor: availablePoints <= 0 ? theme.inputBackground : theme.card,
              borderColor: availablePoints <= 0 ? theme.border : theme.primary,
            }
          ]}
          onPress={handleRepeatCategory}
        >
          <Text style={[styles.buttonText, { color: availablePoints <= 0 ? theme.textSecondary : theme.primary }]}>Kategorie wiederholen</Text>
        </TouchableOpacity>
      </ScrollView>

      <SettingsModal 
        visible={settingsVisible} 
        onClose={() => setSettingsVisible(false)}
        onReset={loadPoints}
      />

      {/* Custom Alert */}
      <CustomAlert
        visible={alertVisible}
        title={alertConfig.title}
        message={alertConfig.message}
        buttons={alertConfig.buttons}
        icon={alertConfig.icon}
        onClose={() => setAlertVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingTop: 50,
    paddingHorizontal: 20,
    paddingBottom: 16,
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
  scrollView: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 40,
  },
  pointsDisplay: {
    padding: 20,
    borderRadius: 16,
    alignItems: 'center',
    marginBottom: 30,
  },
  levelBadge: {
    alignItems: 'center',
  },
  levelLabel: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  levelValue: {
    fontSize: 32,
    fontWeight: 'bold',
  },
  nextLevelInfo: {
    alignItems: 'center',
    minHeight: 48,
    justifyContent: 'center',
  },
  nextLevelText: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  nextLevelValue: {
    fontSize: 32,
    fontWeight: 'bold',
  },
  pointsNeeded: {
    fontSize: 11,
    marginTop: 2,
  },
  maxLevelText: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  pointsRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 8,
  },
  pointsColumn: {
    alignItems: 'center',
    flex: 1,
  },
  pointsColumnInner: {
    alignItems: 'center',
    paddingTop: 12,
    width: '100%',
  },
  pointsLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  pointsValue: {
    fontSize: 48,
    fontWeight: 'bold',
  },
  timerContainer: {
    marginTop: 20,
    alignItems: 'center',
    width: '100%',
  },
  timerLabelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  timerLabel: {
    fontSize: 14,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  timerLabelPoints: {
    fontSize: 12,
    fontWeight: '600',
  },
  timeBoxesContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeBox: {
    borderWidth: 2,
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    minWidth: 60,
    alignItems: 'center',
  },
  timeValue: {
    fontSize: 28,
    fontWeight: 'bold',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  timeLabel: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 2,
  },
  timeSeparator: {
    fontSize: 24,
    fontWeight: 'bold',
    marginHorizontal: 4,
  },
  bonusText: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 12,
  },
  refreshTimer: {
    fontSize: 13,
    marginTop: 8,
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
    // height: 70,
  },
  picker: {
    width: '100%',
    // height: 70,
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
  repeatButton: {
    borderWidth: 2,
  },
  buttonText: {
    fontSize: 18,
    fontWeight: '600',
  },
});
