import CustomAlert, { AlertButton } from '@/components/CustomAlert';
import { useTheme } from '@/contexts/ThemeContext';
import questionsData from '@/data/questions.json';
import { POINTS, storageService } from '@/services/storage';
import { CategoryKey, Question } from '@/types/quiz';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

export default function QuizScreen() {
  const { theme } = useTheme();
  const router = useRouter();
  const { category, repeatMode } = useLocalSearchParams<{ category: CategoryKey; repeatMode?: string }>();

  const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null);
  const [userAnswer, setUserAnswer] = useState<string>('');
  const [letterInputs, setLetterInputs] = useState<string[]>([]);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const letterInputRefs = useRef<(TextInput | null)[]>([]);
  const isNavigatingBack = useRef(false);
  const [selectedOption, setSelectedOption] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [questionsLeft, setQuestionsLeft] = useState(0);
  const [totalQuestions, setTotalQuestions] = useState(0);
  const [completedCount, setCompletedCount] = useState(0);
  const [points, setPoints] = useState(0);
  const [userLevel, setUserLevel] = useState(1);
  const [pointsChange, setPointsChange] = useState(0);
  const [hintShown, setHintShown] = useState(false);
  const [shownQuestionIds, setShownQuestionIds] = useState<string[]>([]);
  const [skippedQuestionIds, setSkippedQuestionIds] = useState<string[]>([]);
  const [resultModalVisible, setResultModalVisible] = useState(false);
  const [resultData, setResultData] = useState<{
    isCorrect: boolean;
    pointsEarned: number;
    correctAnswer?: string | boolean;
    explanation: string;
    hasNegativePoints: boolean;
  } | null>(null);
  const [alertVisible, setAlertVisible] = useState(false);
  const [alertConfig, setAlertConfig] = useState<{
    title: string;
    message: string;
    buttons?: AlertButton[];
    icon?: 'info' | 'error' | 'success' | 'warning';
  }>({ title: '', message: '' });
  const isRepeatMode = repeatMode === 'true';

  // Animation values
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    loadNextQuestion();
    loadPoints();
    // Don't load completed count - start from 0 for this session
  }, []);

  const loadPoints = async () => {
    const currentPoints = await storageService.checkAndApplyHourlyPoints();
    const level = await storageService.getUserLevel();
    setPoints(currentPoints);
    setUserLevel(level);
  };

  const animatePoints = (change: number) => {
    setPointsChange(change);
    
    // Reset animations
    scaleAnim.setValue(1);
    fadeAnim.setValue(1);

    // Animate scale
    Animated.sequence([
      Animated.spring(scaleAnim, {
        toValue: 1.3,
        useNativeDriver: true,
        speed: 20,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        useNativeDriver: true,
        speed: 20,
      }),
    ]).start();

    // Fade out the change indicator
    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 1500,
      delay: 500,
      useNativeDriver: true,
    }).start(() => {
      setPointsChange(0);
    });
  };

  const showHint = async () => {
    if (hintShown) return;
    
    // Check if user can spend 2 points (considering level minimum)
    const canSpend = await storageService.canSpendPoints(2);
    const availablePoints = await storageService.getAvailablePoints();
    
    if (!canSpend || availablePoints < 2) {
      setAlertConfig({
        title: 'Nicht genug Punkte',
        message: `Du brauchst mindestens 2 verfügbare Punkte, um einen Hinweis zu verwenden.\\n\\nVerfügbare Punkte: ${availablePoints}`,
        icon: 'warning',
        buttons: [{ text: 'OK' }],
      });
      setAlertVisible(true);
      return;
    }
    
    const newPoints = await storageService.addPoints(-2);
    setPoints(newPoints);
    animatePoints(-2);
    setHintShown(true);
  };

  // Helper function to get actual category of a question
  const getQuestionCategory = (questionId: string): CategoryKey => {
    const categories: (keyof typeof questionsData)[] = ['general', 'history', 'geography', 'science', 'politics', 'tech'];
    for (const cat of categories) {
      const questions = questionsData[cat] as Question[];
      if (questions.some(q => q.id === questionId)) {
        return cat as CategoryKey;
      }
    }
    return category; // fallback to selected category
  };

  const handleSkip = () => {
    if (currentQuestion) {
      // Track skipped question
      setSkippedQuestionIds(prev => {
        if (!prev.includes(currentQuestion.id)) {
          return [...prev, currentQuestion.id];
        }
        return prev;
      });
      
      // Check if there are any unshown questions left
      // availableQuestions would need to be calculated here, so we'll handle this in loadNextQuestion
    }
    loadNextQuestion();
  };

  const loadNextQuestion = async () => {
    setIsLoading(true);
    setHintShown(false);

    try {
      const currentLevel = await storageService.getUserLevel();
      
      // Get all questions - for "all", get all questions from all categories
      let allQuestions: Question[];
      if (category === 'all') {
        allQuestions = [
          ...(questionsData.general as Question[]),
          ...(questionsData.history as Question[]),
          ...(questionsData.geography as Question[]),
          ...(questionsData.science as Question[]),
          ...(questionsData.politics as Question[]),
          ...(questionsData.tech as Question[]),
        ];
      } else {
        allQuestions = questionsData[category as keyof typeof questionsData] as Question[];
      }
      
      // Filter questions by current level
      const levelQuestions = allQuestions.filter(q => q.level === currentLevel);
      
      // Get questions that have already given points for this level
      const questionsWithPoints = await storageService.getQuestionsWithPointsForLevel(category, currentLevel);
      
      // Get all answered questions for this category
      const answeredQuestionIds = await storageService.getAnsweredQuestionsForCategory(category);
      
      let availableQuestions: Question[];
      
      if (isRepeatMode) {
        // In repeat mode, only show questions from current level that have been answered but NOT given points yet
        // These are questions that were answered incorrectly
        availableQuestions = levelQuestions.filter(
          (q) => answeredQuestionIds.includes(q.id) && !questionsWithPoints.includes(q.id)
        );
      } else {
        // In normal mode, only show questions from current level that have never been answered
        availableQuestions = levelQuestions.filter(
          (q) => !answeredQuestionIds.includes(q.id)
        );
      }

      setQuestionsLeft(availableQuestions.length);
      
      // Calculate counter based on mode
      if (isRepeatMode) {
        // In repeat mode: show how many incorrect questions answered / total incorrect questions
        const incorrectQuestions = levelQuestions.filter(
          q => answeredQuestionIds.includes(q.id) && !questionsWithPoints.includes(q.id)
        );
        const totalIncorrect = incorrectQuestions.length;
        setCompletedCount(0); // Start at 0 for repeat mode session
        setTotalQuestions(totalIncorrect);
      } else {
        // In normal mode: show how many questions answered / total questions in level
        const answeredInLevel = levelQuestions.filter(q => answeredQuestionIds.includes(q.id));
        setCompletedCount(answeredInLevel.length);
        setTotalQuestions(levelQuestions.length);
      }

      if (availableQuestions.length === 0) {
        if (isRepeatMode) {
          // Exit repeat mode - all questions have given points
          setAlertConfig({
            title: 'Alle Fragen abgeschlossen!',
            message: 'Du hast von allen Fragen in diesem Level Punkte verdient!',
            icon: 'success',
            buttons: [{
              text: 'OK',
              onPress: () => router.back(),
            }],
          });
          setAlertVisible(true);
          return;
        } else {
          // Normal mode - all questions in current level completed
          const nextLevelPoints = await storageService.getPointsForNextLevel();
          if (nextLevelPoints !== null && points < nextLevelPoints) {
            // User hasn't reached next level yet
            if (category === 'all') {
              // In All category mode - suggest repeating false answers
              setAlertConfig({
                title: 'All Questions Answered!',
                message: `You've answered all Level ${currentLevel} questions!\\n\\nTo reach Level ${currentLevel + 1}, you need ${nextLevelPoints} points.\\nCurrent points: ${points}\\n\\nTry repeating questions to earn more points from the ones you got wrong!`,
                icon: 'success',
                buttons: [{
                  text: 'Go Back',
                  onPress: () => router.back(),
                }],
              });
            } else {
              // In specific category mode - suggest other categories
              setAlertConfig({
                title: 'Category Complete!',
                message: `You've completed all ${category} questions in Level ${currentLevel}!\\n\\nTo reach Level ${currentLevel + 1}, you need ${nextLevelPoints} points.\\nCurrent points: ${points}\\n\\nTry other categories or repeat questions to earn more points!`,
                icon: 'success',
                buttons: [{
                  text: 'Go Back',
                  onPress: () => router.back(),
                }],
              });
            }
          } else if (nextLevelPoints === null) {
            // Max level reached
            setAlertConfig({
              title: 'Maximales Level!',
              message: `Glückwunsch! Du hast das maximale Level erreicht und alle Fragen abgeschlossen!`,
              icon: 'success',
              buttons: [{
                text: 'Zurück',
                onPress: () => router.back(),
              }],
            });
          } else {
            // Should have leveled up - reload level
            const newLevel = await storageService.getUserLevel();
            setUserLevel(newLevel);
            setAlertConfig({
              title: `Level erhöht!`,
              message: `Glückwunsch! Du hast Level ${newLevel} erreicht!`,
              icon: 'success',
              buttons: [{
                text: 'Weiter',
                onPress: () => loadNextQuestion(),
              }],
            });
          }
          setAlertVisible(true);
          return;
        }
      }

      // Pick next question based on priority:
      // Only show questions that haven't been shown yet in this session
      let nextQuestion: Question | null = null;
      
      const unshownQuestions = availableQuestions.filter(q => !shownQuestionIds.includes(q.id));
      
      if (unshownQuestions.length > 0) {
        // Show unshown questions
        const randomIndex = Math.floor(Math.random() * unshownQuestions.length);
        nextQuestion = unshownQuestions[randomIndex];
        
        // Reset inputs for new question
        setUserAnswer('');
        setLetterInputs([]);
        setSelectedOption('');
        
        setCurrentQuestion(nextQuestion);
        // Track that this question has been shown
        setShownQuestionIds(prev => [...prev, nextQuestion!.id]);
        
        // Initialize letter inputs for text questions
        if (nextQuestion.type === 'text') {
          setLetterInputs(new Array(String(nextQuestion.answer).length).fill(''));
        }
      } else {
        // No unshown questions left - show alert and keep current question
        // Make sure current question's inputs stay intact
        if (currentQuestion && currentQuestion.type === 'text') {
          // Ensure letter inputs remain for the current text question
          if (letterInputs.length === 0) {
            setLetterInputs(new Array(String(currentQuestion.answer).length).fill(''));
          }
        }
        
        setAlertConfig({
          title: 'Keine weiteren Fragen',
          message: 'Du hast alle verfügbaren Fragen in dieser Sitzung gesehen. Bitte beantworte diese Frage oder gehe zurück zum Startbildschirm.',
          icon: 'info',
          buttons: [{
            text: 'OK',
          }],
        });
        setAlertVisible(true);
      }
    } catch (error) {
      console.error('Error loading question:', error);
      setAlertConfig({
        title: 'Fehler',
        message: 'Frage konnte nicht geladen werden',
        icon: 'error',
        buttons: [{ text: 'OK' }],
      });
      setAlertVisible(true);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!currentQuestion) return;

    let isCorrect = false;
    let userAnswerValue: string | boolean = '';

    // Get user's answer based on question type
    if (currentQuestion.type === 'multiple') {
      userAnswerValue = selectedOption;
      if (!selectedOption) {
        setAlertConfig({
          title: 'Keine Antwort',
          message: 'Bitte wähle eine Option',
          icon: 'warning',
          buttons: [{ text: 'OK' }],
        });
        setAlertVisible(true);
        return;
      }
    } else if (currentQuestion.type === 'text') {
      userAnswerValue = letterInputs.join('').trim();
      if (!userAnswerValue) {
        setAlertConfig({
          title: 'Keine Antwort',
          message: 'Bitte gib deine Antwort ein',
          icon: 'warning',
          buttons: [{ text: 'OK' }],
        });
        setAlertVisible(true);
        return;
      }
    } else if (currentQuestion.type === 'boolean') {
      userAnswerValue = selectedOption === 'true';
      if (!selectedOption) {
        setAlertConfig({
          title: 'Keine Antwort',
          message: 'Bitte wähle Wahr oder Falsch',
          icon: 'warning',
          buttons: [{ text: 'OK' }],
        });
        setAlertVisible(true);
        return;
      }
    }

    // Check if answer is correct
    if (currentQuestion.type === 'text') {
      // Case-insensitive comparison for text answers
      isCorrect =
        String(userAnswerValue).toLowerCase() ===
        String(currentQuestion.answer).toLowerCase();
    } else {
      isCorrect = userAnswerValue === currentQuestion.answer;
    }

    // Calculate points
    const pointsEarned = isCorrect 
      ? POINTS[currentQuestion.type].correct 
      : POINTS[currentQuestion.type].incorrect;
    
    // Check if user can afford to lose points (if answer is wrong)
    if (pointsEarned < 0) {
      const canSpend = await storageService.canSpendPoints(Math.abs(pointsEarned));
      if (!canSpend) {
        const minPoints = await storageService.getMinimumPointsForCurrentLevel();
        const available = await storageService.getAvailablePoints();
        setAlertConfig({
          title: 'Not Enough Points',
          message: `You cannot go below ${minPoints} points (your current level minimum).\\n\\nAvailable points: ${available}\\n\\nYou need to answer correctly or wait for point regeneration.`,
          icon: 'warning',
          buttons: [{ 
            text: 'OK',
            onPress: () => router.back(),
          }],
        });
        setAlertVisible(true);
        return;
      }
    }
    
    // Update points
    const newPoints = await storageService.addPoints(pointsEarned);
    const newLevel = await storageService.getUserLevel();
    
    // Check if user leveled up
    const leveledUp = newLevel > userLevel;
    
    setPoints(newPoints);
    setUserLevel(newLevel);
    animatePoints(pointsEarned);

    // If leveled up, give bonus points
    if (leveledUp) {
      const bonusPoints = await storageService.addPoints(10);
      setPoints(bonusPoints);
      
      // Show level up alert
      setAlertConfig({
        title: '🎉 Level Up!',
        message: `Congratulations! You've reached Level ${newLevel}!\n\nBonus: +10 points`,
        icon: 'success',
        buttons: [{ 
          text: 'Awesome!',
          onPress: () => {
            setAlertVisible(false);
            // Continue with next question after level up
            loadNextQuestion();
          }
        }],
      });
      setAlertVisible(true);
    }

    // Mark question as answered with its actual category
    const actualCategory = getQuestionCategory(currentQuestion.id);
    await storageService.markQuestionAsAnswered(currentQuestion.id, actualCategory);
    
    // Remove from skipped list since it's now answered
    setSkippedQuestionIds(prev => prev.filter(id => id !== currentQuestion.id));
    
    // If answered in "all" category mode, also mark it as answered for "all"
    if (category === 'all' && actualCategory !== 'all') {
      await storageService.markQuestionAsAnswered(currentQuestion.id, 'all');
    }
    
    // If correct, mark this question as having given points for this level
    if (isCorrect) {
      await storageService.markQuestionAsGivingPoints(currentQuestion.id, category, userLevel);
      
      // If answered in "all" category mode, also mark it as giving points for the actual category
      if (category === 'all' && actualCategory !== 'all') {
        await storageService.markQuestionAsGivingPoints(currentQuestion.id, actualCategory, userLevel);
      }
    }
    
    // Increment completed count for this session
    if (isRepeatMode) {
      setCompletedCount(prev => prev + 1);
    }
    
    // Check if user has reached minimum points for level after wrong answer
    const availablePoints = await storageService.getAvailablePoints();
    const hasNoAvailablePoints = availablePoints <= 0;

    // Show result in custom modal
    setResultData({
      isCorrect,
      pointsEarned,
      correctAnswer: isCorrect ? undefined : currentQuestion.answer,
      explanation: currentQuestion.explanation,
      hasNegativePoints: hasNoAvailablePoints,
    });
    setResultModalVisible(true);
  };

  const handleResultModalClose = () => {
    setResultModalVisible(false);
    if (resultData?.hasNegativePoints) {
      router.back();
    } else {
      loadNextQuestion();
    }
  };

  if (isLoading) {
    return (
      <View style={[styles.container, styles.centerContent, { backgroundColor: theme.background }]}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  if (!currentQuestion) {
    return (
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        <Stack.Screen
          options={{
            headerStyle: {
              backgroundColor: theme.background,
            },
            headerTintColor: theme.text,
            headerShadowVisible: false,
            title: category?.charAt(0).toUpperCase() + category?.slice(1) || 'Quiz',
          }}
        />
        <View style={{ height: 1, backgroundColor: theme.border }} />
        <View style={[styles.centerContent, { flex: 1 }]}>
          <Text style={[styles.message, { color: theme.text }]}>Keine Fragen verfügbar</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <Stack.Screen
        options={{
          headerStyle: {
            backgroundColor: theme.background,
          },
          headerTintColor: theme.text,
          headerShadowVisible: false,
          headerTitle: () => (
            <View style={styles.headerCenter}>
              <Text style={[styles.headerLevelText, { color: theme.primary }]}>
                Level {userLevel}
              </Text>
              <Text style={[styles.headerText, { color: theme.text }]}>
                {completedCount}/{totalQuestions}
              </Text>
            </View>
          ),
          headerRight: () => (
            <View style={styles.headerRight}>
              <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
                <Text style={[styles.headerPointsValue, { color: points < 0 ? theme.error : theme.success }]}>
                  {points}
                </Text>
              </Animated.View>
              {pointsChange !== 0 && (
                <Animated.Text
                  style={[
                    styles.headerPointsChange,
                    {
                      color: pointsChange > 0 ? theme.success : theme.error,
                      opacity: fadeAnim,
                    },
                  ]}
                >
                  {pointsChange > 0 ? '+' : ''}{pointsChange}
                </Animated.Text>
              )}
            </View>
          ),
        }}
      />
      
      {/* Header Border */}
      <View style={{ height: 1, backgroundColor: theme.border }} />

      <ScrollView style={styles.scrollContent}>
        <View style={styles.content}>
          {/* Question */}
          <View style={[styles.questionContainer, { backgroundColor: theme.pointsCard }]}>
            <Text style={[styles.questionText, { color: theme.text }]}>
              {currentQuestion.question}
          </Text>
        </View>

        {/* Answer Options */}
        {currentQuestion.type === 'multiple' && currentQuestion.options && (
          <View style={styles.optionsContainer}>
            {currentQuestion.options.map((option, index) => (
              <TouchableOpacity
                key={index}
                style={[
                  styles.optionButton,
                  {
                    backgroundColor: selectedOption === option ? theme.primary : theme.card,
                    borderColor: selectedOption === option ? 'transparent' : theme.border,
                  },
                ]}
                onPress={() => setSelectedOption(option)}
              >
                <Text
                  style={[
                    styles.optionText,
                    {
                      color: selectedOption === option ? theme.buttonText : theme.text,
                    },
                  ]}
                >
                  {option}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {currentQuestion.type === 'boolean' && (
          <View style={styles.optionsContainer}>
            <TouchableOpacity
              style={[
                styles.optionButton,
                {
                  backgroundColor: selectedOption === 'true' ? theme.primary : theme.card,
                  borderColor: selectedOption === 'true' ? 'transparent' : theme.border,
                },
              ]}
              onPress={() => setSelectedOption('true')}
            >
              <Text
                style={[
                  styles.optionText,
                  {
                    color: selectedOption === 'true' ? theme.buttonText : theme.text,
                  },
                ]}
              >
                ✓ True
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.optionButton,
                {
                  backgroundColor: selectedOption === 'false' ? theme.primary : theme.card,
                  borderColor: selectedOption === 'false' ? 'transparent' : theme.border,
                },
              ]}
              onPress={() => setSelectedOption('false')}
            >
              <Text
                style={[
                  styles.optionText,
                  {
                    color: selectedOption === 'false' ? theme.buttonText : theme.text,
                  },
                ]}
              >
                ✗ False
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {currentQuestion.type === 'text' && (
          <View style={styles.textInputContainer}>
            <View style={styles.letterIndicatorContainer}>
              {letterInputs.map((letter, index) => {
                const answerChar = String(currentQuestion.answer)[index];
                const isSpace = answerChar === ' ';
                const isNumericAnswer = /^[0-9\s]+$/.test(String(currentQuestion.answer));
                
                return (
                  <View key={index} style={{ position: 'relative' }}>
                    {isSpace ? (
                      <View
                        style={[
                          styles.letterBox,
                          styles.spaceBox,
                          {
                            backgroundColor: theme.border,
                            borderColor: theme.border,
                          },
                        ]}
                      />
                    ) : (
                      <>
                        <TextInput
                          ref={(ref) => { letterInputRefs.current[index] = ref; }}
                          style={[
                            styles.letterBox,
                            {
                              backgroundColor: theme.inputBackground,
                              color: theme.text,
                              borderColor: theme.border,
                            },
                          ]}
                          value={letter}
                          onChangeText={(text) => {
                            const newInputs = [...letterInputs];
                            const currentValue = letterInputs[index]; // Get current value before any changes
                            
                            if (text.length > 0) {
                              // Take only the last character typed
                              const newChar = isNumericAnswer ? text.slice(-1) : text.slice(-1).toUpperCase();
                              
                              // If current box already has a letter AND user types a new one, 
                              // put the new char in next box instead
                              if (currentValue && index < letterInputs.length - 1) {
                                // Find next non-space index
                                let nextIndex = index + 1;
                                while (nextIndex < letterInputs.length && String(currentQuestion.answer)[nextIndex] === ' ') {
                                  nextIndex++;
                                }
                                
                                if (nextIndex < letterInputs.length) {
                                  // Current box stays the same, put new char in next non-space box
                                  newInputs[nextIndex] = newChar;
                                  setLetterInputs(newInputs);
                                  isNavigatingBack.current = false;
                                  setFocusedIndex(nextIndex);
                                  requestAnimationFrame(() => {
                                    letterInputRefs.current[nextIndex]?.focus();
                                  });
                                }
                              } else {
                                // Normal behavior - set char and move to next
                                newInputs[index] = newChar;
                                setLetterInputs(newInputs);
                                isNavigatingBack.current = false;
                                
                                // Find next non-space index
                                let nextIndex = index + 1;
                                while (nextIndex < letterInputs.length && String(currentQuestion.answer)[nextIndex] === ' ') {
                                  nextIndex++;
                                }
                                
                                // Auto-focus next input
                                if (nextIndex < letterInputs.length) {
                                  setFocusedIndex(nextIndex);
                                  requestAnimationFrame(() => {
                                    letterInputRefs.current[nextIndex]?.focus();
                                  });
                                } else {
                                  setFocusedIndex(index);
                                }
                              }
                            } else if (text.length === 0) {
                              // Deletion happened - handled in onKeyPress
                            }
                          }}
                          onFocus={() => {
                            setFocusedIndex(index);
                          }}
                          onBlur={() => {
                            setFocusedIndex(null);
                          }}
                          onKeyPress={({ nativeEvent }) => {
                            // Handle backspace
                            if (nativeEvent.key === 'Backspace') {
                              const newInputs = [...letterInputs];
                              
                              if (letterInputs[index]) {
                                // Current field has a letter - remove it and stay here
                                newInputs[index] = '';
                                setLetterInputs(newInputs);
                                setFocusedIndex(index);
                              } else if (index > 0) {
                                // Find previous non-space index
                                let prevIndex = index - 1;
                                while (prevIndex >= 0 && String(currentQuestion.answer)[prevIndex] === ' ') {
                                  prevIndex--;
                                }
                                
                                if (prevIndex >= 0) {
                                  // Current field is empty - remove previous letter and move there
                                  newInputs[prevIndex] = '';
                                  setLetterInputs(newInputs);
                                  isNavigatingBack.current = true;
                                  setFocusedIndex(prevIndex);
                                  setTimeout(() => {
                                    letterInputRefs.current[prevIndex]?.focus();
                                    setTimeout(() => {
                                      isNavigatingBack.current = false;
                                    }, 50);
                                  }, 10);
                                }
                              }
                            }
                          }}
                          maxLength={2}
                          keyboardType={isNumericAnswer ? 'number-pad' : 'default'}
                          autoCapitalize={isNumericAnswer ? 'none' : 'characters'}
                          autoCorrect={false}
                          textAlign="center"
                          selection={{ start: 0, end: 0 }}
                          caretHidden={true}
                        />
                        {focusedIndex === index && !letter && (
                          <View style={[styles.customCursor, { backgroundColor: theme.text }]} />
                        )}
                      </>
                    )}
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* Hint Display */}
        {hintShown && (
          <View style={[styles.hintContainer, { backgroundColor: theme.card, borderColor: theme.secondary }]}>
            <Text style={[styles.hintLabel, { color: theme.secondary }]}>💡 Hinweis:</Text>
            <Text style={[styles.hintText, { color: theme.text }]}>
              {currentQuestion.hint}
            </Text>
          </View>
        )}
        </View>
      </ScrollView>

      {/* Bottom Action Buttons */}
      <View style={styles.bottomActions}>
        {/* Hint Button - Bottom Left */}
        {!hintShown && (
          <TouchableOpacity
            style={[
              styles.iconButton,
              styles.leftButton,
              { 
                backgroundColor: theme.card,
                borderColor: theme.secondary,
                opacity: points < 2 ? 0.5 : 1,
              }
            ]}
            onPress={showHint}
            disabled={points < 2}
          >
            <Ionicons 
              name="bulb" 
              size={28} 
              color={points < 2 ? theme.textSecondary : theme.secondary} 
            />
          </TouchableOpacity>
        )}

        {/* Submit Button - Bottom Center */}
        <TouchableOpacity
          style={[
            styles.submitIconButton,
            { 
              backgroundColor: (() => {
                // Check if answer is selected based on question type
                if (!currentQuestion) return theme.card;
                if (currentQuestion.type === 'multiple' || currentQuestion.type === 'boolean') {
                  return selectedOption ? theme.primary : theme.card;
                }
                if (currentQuestion.type === 'text') {
                  const allFilled = letterInputs.length > 0 && letterInputs.every(letter => letter.trim() !== '');
                  return allFilled ? theme.primary : theme.card;
                }
                return theme.card;
              })(),
              borderColor: (() => {
                if (!currentQuestion) return theme.border;
                if (currentQuestion.type === 'multiple' || currentQuestion.type === 'boolean') {
                  return selectedOption ? theme.primary : theme.border;
                }
                if (currentQuestion.type === 'text') {
                  const allFilled = letterInputs.length > 0 && letterInputs.every(letter => letter.trim() !== '');
                  return allFilled ? theme.primary : theme.border;
                }
                return theme.border;
              })(),
              borderWidth: 2,
              opacity: (() => {
                if (!currentQuestion) return 0.5;
                if (currentQuestion.type === 'multiple' || currentQuestion.type === 'boolean') {
                  return selectedOption ? 1 : 0.5;
                }
                if (currentQuestion.type === 'text') {
                  const allFilled = letterInputs.length > 0 && letterInputs.every(letter => letter.trim() !== '');
                  return allFilled ? 1 : 0.5;
                }
                return 0.5;
              })(),
            }
          ]}
          onPress={handleSubmit}
        >
          <Ionicons 
            name="checkmark" 
            size={50} 
            color={(() => {
              if (!currentQuestion) return theme.textSecondary;
              if (currentQuestion.type === 'multiple' || currentQuestion.type === 'boolean') {
                return selectedOption ? theme.buttonText : theme.textSecondary;
              }
              if (currentQuestion.type === 'text') {
                const allFilled = letterInputs.length > 0 && letterInputs.every(letter => letter.trim() !== '');
                return allFilled ? theme.buttonText : theme.textSecondary;
              }
              return theme.textSecondary;
            })()} 
          />
        </TouchableOpacity>

        {/* Skip Button - Bottom Right */}
        <TouchableOpacity
          style={[
            styles.iconButton,
            styles.rightButton,
            { 
              backgroundColor: theme.card,
              borderColor: theme.textSecondary,
            }
          ]}
          onPress={handleSkip}
        >
          <Ionicons 
            name="play-skip-forward" 
            size={28} 
            color={theme.textSecondary} 
          />
        </TouchableOpacity>
      </View>

      {/* Result Modal */}
      <Modal
        visible={resultModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={handleResultModalClose}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.resultModal, { backgroundColor: theme.card }]}>
            <View style={[
              styles.resultHeader,
              { backgroundColor: resultData?.isCorrect ? theme.success : theme.error }
            ]}>
              <View style={styles.resultTitleContainer}>
                <Ionicons 
                  name={resultData?.isCorrect ? "checkmark-circle" : "close-circle"} 
                  size={32} 
                  color="#FFFFFF" 
                />
                <Text style={styles.resultTitle}>
                  {resultData?.isCorrect ? 'Richtig!' : 'Falsch'}
                </Text>
              </View>
            </View>

            <ScrollView style={styles.resultContent}>
              <View style={[styles.pointsBadge, {
                backgroundColor: resultData?.isCorrect ? theme.success : theme.error,
              }]}>
                <Text style={styles.pointsText}>
                  {resultData?.pointsEarned && resultData.pointsEarned > 0 ? '+' : ''}{resultData?.pointsEarned} Punkte
                </Text>
              </View>

              {!resultData?.isCorrect && (
                <View style={[styles.correctAnswerBox, { backgroundColor: theme.background, borderColor: theme.border }]}>
                  <Text style={[styles.correctAnswerLabel, { color: theme.textSecondary }]}>Richtige Antwort:</Text>
                  <Text style={[styles.correctAnswerText, { color: theme.text }]}>
                    {String(resultData?.correctAnswer)}
                  </Text>
                </View>
              )}

              <View style={styles.explanationBox}>
                <Text style={[styles.explanationLabel, { color: theme.primary }]}>Erklärung:</Text>
                <Text style={[styles.explanationText, { color: theme.text }]}>
                  {resultData?.explanation}
                </Text>
              </View>

              {resultData?.hasNegativePoints && (
                <View style={[styles.warningBox, { backgroundColor: theme.error + '20', borderColor: theme.error }]}>
                  <View style={styles.warningHeader}>
                    <Ionicons name="warning" size={20} color={theme.error} />
                    <Text style={[styles.warningText, { color: theme.error }]}>Nicht genug Punkte</Text>
                  </View>
                  <Text style={[styles.warningSubtext, { color: theme.text }]}>
                    Du hast 0 oder negative Punkte. Du erhältst automatisch +2 Punkte jede Stunde.
                  </Text>
                </View>
              )}
            </ScrollView>

            <TouchableOpacity
              style={[styles.resultButton, { backgroundColor: theme.primary }]}
              onPress={handleResultModalClose}
            >
              <Text style={[styles.resultButtonText, { color: theme.buttonText }]}>
                {resultData?.hasNegativePoints ? 'Zurück' : 'Nächste Frage'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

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
  centerContent: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerCenter: {
    alignItems: 'center',
  },
  headerLevelText: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  headerText: {
    fontSize: 16,
    fontWeight: '600',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 10,
    position: 'relative',
  },
  headerPointsValue: {
    fontSize: 22,
    fontWeight: 'bold',
  },
  headerPointsChange: {
    position: 'absolute',
    top: -8,
    right: -25,
    fontSize: 16,
    fontWeight: 'bold',
  },
  scrollContent: {
    flex: 1,
  },
  content: {
    padding: 20,
  },
  questionContainer: {
    padding: 24,
    borderRadius: 16,
    marginBottom: 30,
    minHeight: 120,
    justifyContent: 'center',
  },
  questionText: {
    fontSize: 20,
    fontWeight: '600',
    lineHeight: 28,
    textAlign: 'center',
  },
  optionsContainer: {
    marginBottom: 12,
  },
  optionButton: {
    padding: 18,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 2,
  },
  optionText: {
    fontSize: 16,
    fontWeight: '500',
    textAlign: 'center',
  },
  textInputContainer: {
    marginBottom: 12,
  },
  textInput: {
    padding: 18,
    borderRadius: 12,
    fontSize: 16,
    borderWidth: 2,
  },
  letterIndicatorContainer: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    flexWrap: 'wrap',
    gap: 8,
    alignSelf: 'center',
  },
  letterBox: {
    width: 42,
    height: 52,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderRadius: 8,
    fontSize: 24,
    fontWeight: '600',
  },
  bottomActions: {
    position: 'absolute',
    bottom: 20,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingHorizontal: 20,
  },
  iconButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  leftButton: {
    position: 'absolute',
    left: 20,
  },
  rightButton: {
    position: 'absolute',
    right: 20,
  },
  submitIconButton: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 8,
  },
  submitIconText: {
    fontSize: 40,
  },
  iconButtonText: {
    fontSize: 24,
  },
  hintContainer: {
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    marginBottom: 16,
  },
  hintLabel: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 8,
  },
  hintText: {
    fontSize: 15,
    lineHeight: 22,
  },
  message: {
    fontSize: 18,
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  resultModal: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 10,
  },
  resultHeader: {
    padding: 20,
    alignItems: 'center',
  },
  resultTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  resultTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  resultContent: {
    maxHeight: 400,
  },
  pointsBadge: {
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    marginTop: 20,
    marginBottom: 20,
  },
  pointsText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
  },
  correctAnswerBox: {
    marginHorizontal: 20,
    marginBottom: 20,
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
  },
  correctAnswerLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  correctAnswerText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  explanationBox: {
    marginHorizontal: 20,
    marginBottom: 20,
  },
  explanationLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  explanationText: {
    fontSize: 15,
    lineHeight: 22,
  },
  warningBox: {
    marginHorizontal: 20,
    marginBottom: 20,
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
  },
  warningHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  warningText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  warningSubtext: {
    fontSize: 14,
    lineHeight: 20,
  },
  customCursor: {
    position: 'absolute',
    bottom: 8,
    left: '50%',
    transform: [{ translateX: -10 }],
    width: 20,
    height: 2,
    borderRadius: 1,
  },
  spaceBox: {
    opacity: 0.5,
  },
  resultButton: {
    margin: 20,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  resultButtonText: {
    fontSize: 18,
    fontWeight: 'bold',
  },
});
