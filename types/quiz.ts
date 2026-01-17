export type QuestionType = 'multiple' | 'text' | 'boolean';

export interface Question {
  id: string;
  question: string;
  type: QuestionType;
  options?: string[];
  answer: string | boolean;
  explanation: string;
  hint: string;
  level: number;
}

export type CategoryKey = 'all' | 'general' | 'history' | 'geography' | 'science' | 'politics' | 'tech';

export interface QuestionsData {
  general: Question[];
  history: Question[];
  geography: Question[];
  science: Question[];
  politics: Question[];
  tech: Question[];
}

export interface AnsweredQuestion {
  questionId: string;
  category: CategoryKey;
  answeredAt: number;
}
