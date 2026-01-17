import { AnsweredQuestion, CategoryKey } from '@/types/quiz';
import AsyncStorage from '@react-native-async-storage/async-storage';

const ANSWERED_QUESTIONS_KEY = '@answered_questions';
const POINTS_KEY = '@points';
const LAST_POINTS_REFRESH_KEY = '@last_points_refresh';
const LEVEL_ANSWERED_QUESTIONS_KEY = '@level_answered_questions'; // Track which questions gave points per level
const POINTS_PER_HOUR = 2;
const HOUR_IN_MS = 60 * 60 * 1000;

// Level system: 17 levels with point thresholds
export const LEVEL_THRESHOLDS = [
  { level: 1, minPoints: 0 },
  { level: 2, minPoints: 200 },
  { level: 3, minPoints: 400 },
  { level: 4, minPoints: 600 },
  { level: 5, minPoints: 800 },
  { level: 6, minPoints: 1000 },
  { level: 7, minPoints: 1200 },
  { level: 8, minPoints: 1400 },
  { level: 9, minPoints: 1600 },
  { level: 10, minPoints: 1800 },
  { level: 11, minPoints: 2000 },
  { level: 12, minPoints: 2200 },
  { level: 13, minPoints: 2400 },
  { level: 14, minPoints: 2600 },
  { level: 15, minPoints: 2800 },
  { level: 16, minPoints: 3000 },
  { level: 17, minPoints: 3200 },
];

export const POINTS = {
  multiple: { correct: 10, incorrect: -4 },
  text: { correct: 15, incorrect: -3 },
  boolean: { correct: 5, incorrect: -5 },
};

export const storageService = {
  // Get all answered questions
  async getAnsweredQuestions(): Promise<AnsweredQuestion[]> {
    try {
      const data = await AsyncStorage.getItem(ANSWERED_QUESTIONS_KEY);
      return data ? JSON.parse(data) : [];
    } catch (error) {
      console.error('Error getting answered questions:', error);
      return [];
    }
  },

  // Add a question to answered list
  async markQuestionAsAnswered(questionId: string, category: CategoryKey): Promise<void> {
    try {
      const answered = await this.getAnsweredQuestions();
      const newAnswer: AnsweredQuestion = {
        questionId,
        category,
        answeredAt: Date.now(),
      };
      answered.push(newAnswer);
      await AsyncStorage.setItem(ANSWERED_QUESTIONS_KEY, JSON.stringify(answered));
    } catch (error) {
      console.error('Error marking question as answered:', error);
    }
  },

  // Get answered questions for a specific category
  async getAnsweredQuestionsForCategory(category: CategoryKey): Promise<string[]> {
    try {
      const answered = await this.getAnsweredQuestions();
      
      // For 'all', return all answered questions from all categories
      if (category === 'all') {
        return answered.map(q => q.questionId);
      }
      
      return answered
        .filter(q => q.category === category)
        .map(q => q.questionId);
    } catch (error) {
      console.error('Error getting answered questions for category:', error);
      return [];
    }
  },

  // Check if a question has been answered
  async isQuestionAnswered(questionId: string): Promise<boolean> {
    try {
      const answered = await this.getAnsweredQuestions();
      return answered.some(q => q.questionId === questionId);
    } catch (error) {
      console.error('Error checking if question is answered:', error);
      return false;
    }
  },

  // Get count of completed questions for a category
  async getCompletedCount(category: CategoryKey): Promise<number> {
    try {
      const answeredIds = await this.getAnsweredQuestionsForCategory(category);
      return answeredIds.length;
    } catch (error) {
      console.error('Error getting completed count:', error);
      return 0;
    }
  },

  // Reset answered questions (for repeat functionality)
  async resetAnsweredQuestions(category?: CategoryKey): Promise<void> {
    try {
      if (category) {
        // Reset only for specific category
        const answered = await this.getAnsweredQuestions();
        const filtered = answered.filter(q => q.category !== category);
        await AsyncStorage.setItem(ANSWERED_QUESTIONS_KEY, JSON.stringify(filtered));
      } else {
        // Reset all - remove answered questions, reset points to 10, and reset timestamp
        await AsyncStorage.removeItem(ANSWERED_QUESTIONS_KEY);
        await AsyncStorage.setItem(POINTS_KEY, '10');
        await AsyncStorage.setItem(LAST_POINTS_REFRESH_KEY, Date.now().toString());
      }
    } catch (error) {
      console.error('Error resetting answered questions:', error);
    }
  },

  // Get current points
  async getPoints(): Promise<number> {
    try {
      const data = await AsyncStorage.getItem(POINTS_KEY);
      return data ? parseInt(data, 10) : 10;
    } catch (error) {
      console.error('Error getting points:', error);
      return 10;
    }
  },

  // Add points
  async addPoints(points: number): Promise<number> {
    try {
      const currentPoints = await this.getPoints();
      const newPoints = currentPoints + points;
      await AsyncStorage.setItem(POINTS_KEY, newPoints.toString());
      return newPoints;
    } catch (error) {
      console.error('Error adding points:', error);
      const fallbackPoints = await this.getPoints();
      return fallbackPoints;
    }
  },

  // Check and apply hourly point regeneration (only when available points are 0 or less)
  async checkAndApplyHourlyPoints(): Promise<number> {
    try {
      const availablePoints = await this.getAvailablePoints();
      
      // Only regenerate if available points are 0 or less
      if (availablePoints > 0) {
        return await this.getPoints();
      }
      
      const now = Date.now();
      const lastRefreshStr = await AsyncStorage.getItem(LAST_POINTS_REFRESH_KEY);
      
      // If no last refresh timestamp exists, set it now
      if (!lastRefreshStr) {
        await AsyncStorage.setItem(LAST_POINTS_REFRESH_KEY, now.toString());
        return await this.getPoints();
      }
      
      const lastRefresh = parseInt(lastRefreshStr, 10);
      const hoursPassed = Math.floor((now - lastRefresh) / HOUR_IN_MS);
      
      if (hoursPassed > 0) {
        const pointsToAdd = hoursPassed * POINTS_PER_HOUR;
        const currentPoints = await this.getPoints();
        const newPoints = currentPoints + pointsToAdd;
        
        await AsyncStorage.setItem(POINTS_KEY, newPoints.toString());
        await AsyncStorage.setItem(LAST_POINTS_REFRESH_KEY, now.toString());
        
        return newPoints;
      }
      
      return await this.getPoints();
    } catch (error) {
      console.error('Error checking hourly points:', error);
      return await this.getPoints();
    }
  },

  // Get time until next point refresh in milliseconds (only relevant when available points <= 0)
  async getTimeUntilNextRefresh(): Promise<number> {
    try {
      const availablePoints = await this.getAvailablePoints();
      
      // If available points are above 0, regeneration doesn't apply
      if (availablePoints > 0) {
        return 0;
      }
      
      const now = Date.now();
      const lastRefreshStr = await AsyncStorage.getItem(LAST_POINTS_REFRESH_KEY);
      
      // If no last refresh timestamp exists, set it now and return full hour
      if (!lastRefreshStr) {
        await AsyncStorage.setItem(LAST_POINTS_REFRESH_KEY, now.toString());
        return HOUR_IN_MS;
      }
      
      const lastRefresh = parseInt(lastRefreshStr, 10);
      const nextRefresh = lastRefresh + HOUR_IN_MS;
      const timeUntil = Math.max(0, nextRefresh - now);
      
      return timeUntil;
    } catch (error) {
      console.error('Error getting time until refresh:', error);
      return HOUR_IN_MS;
    }
  },

  // Get user's current level based on total points
  async getUserLevel(): Promise<number> {
    try {
      const points = await this.getPoints();
      for (let i = LEVEL_THRESHOLDS.length - 1; i >= 0; i--) {
        if (points >= LEVEL_THRESHOLDS[i].minPoints) {
          return LEVEL_THRESHOLDS[i].level;
        }
      }
      return 1;
    } catch (error) {
      console.error('Error getting user level:', error);
      return 1;
    }
  },

  // Get minimum points required for current level
  async getMinimumPointsForCurrentLevel(): Promise<number> {
    try {
      const level = await this.getUserLevel();
      const threshold = LEVEL_THRESHOLDS.find(t => t.level === level);
      return threshold ? threshold.minPoints : 0;
    } catch (error) {
      console.error('Error getting minimum points:', error);
      return 0;
    }
  },

  // Get available points (total points - minimum for current level)
  async getAvailablePoints(): Promise<number> {
    try {
      const totalPoints = await this.getPoints();
      const minimumPoints = await this.getMinimumPointsForCurrentLevel();
      return totalPoints - minimumPoints;
    } catch (error) {
      console.error('Error getting available points:', error);
      return 0;
    }
  },

  // Check if user can spend points without going below level minimum
  async canSpendPoints(amount: number): Promise<boolean> {
    try {
      const availablePoints = await this.getAvailablePoints();
      return availablePoints >= amount;
    } catch (error) {
      console.error('Error checking if can spend points:', error);
      return false;
    }
  },

  // Get points needed for next level
  async getPointsForNextLevel(): Promise<number | null> {
    try {
      const currentLevel = await this.getUserLevel();
      const nextLevelThreshold = LEVEL_THRESHOLDS.find(t => t.level === currentLevel + 1);
      return nextLevelThreshold ? nextLevelThreshold.minPoints : null;
    } catch (error) {
      console.error('Error getting points for next level:', error);
      return null;
    }
  },

  // Get questions that have given points for a specific category and level
  async getQuestionsWithPointsForLevel(category: CategoryKey, level: number): Promise<string[]> {
    try {
      const data = await AsyncStorage.getItem(LEVEL_ANSWERED_QUESTIONS_KEY);
      const levelAnswered: Record<string, Record<number, string[]>> = data ? JSON.parse(data) : {};
      return levelAnswered[category]?.[level] || [];
    } catch (error) {
      console.error('Error getting questions with points for level:', error);
      return [];
    }
  },

  // Mark a question as having given points for a specific category and level
  async markQuestionAsGivingPoints(questionId: string, category: CategoryKey, level: number): Promise<void> {
    try {
      const data = await AsyncStorage.getItem(LEVEL_ANSWERED_QUESTIONS_KEY);
      const levelAnswered: Record<string, Record<number, string[]>> = data ? JSON.parse(data) : {};
      
      if (!levelAnswered[category]) {
        levelAnswered[category] = {};
      }
      if (!levelAnswered[category][level]) {
        levelAnswered[category][level] = [];
      }
      
      if (!levelAnswered[category][level].includes(questionId)) {
        levelAnswered[category][level].push(questionId);
        await AsyncStorage.setItem(LEVEL_ANSWERED_QUESTIONS_KEY, JSON.stringify(levelAnswered));
      }
    } catch (error) {
      console.error('Error marking question as giving points:', error);
    }
  },
};
