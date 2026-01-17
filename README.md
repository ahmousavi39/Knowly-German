# Knowly Quiz App

A cross-platform quiz application built with React Native and Expo that tests your knowledge across multiple categories.

## Features

- 📚 **Multiple Categories**: General Knowledge, History, Geography, Science, Politics, and Technology
- ❓ **Various Question Types**: 
  - Multiple choice (4 options)
  - Text input (write your answer)
  - True/False questions
- 🎯 **Smart Tracking**: Questions won't repeat until you complete all questions in a category
- 🔄 **Reset Functionality**: Reset your progress to retake all questions
- 🌓 **Dark/Light Mode**: Automatic theme switching with manual toggle
- 💾 **Persistent Storage**: Your progress is saved locally

## Getting Started

### Prerequisites

- Node.js (v20.19.4 or higher recommended)
- npm or yarn
- Expo CLI

### Installation

```bash
npm install
```

### Running the App

```bash
# Start the development server
npm start

# Run on iOS
npm run ios

# Run on Android
npm run android

# Run on Web
npm run web
```

## Project Structure

```
├── app/
│   ├── (tabs)/
│   │   └── index.tsx          # Home screen with category selection
│   ├── quiz.tsx                # Quiz screen
│   └── _layout.tsx             # Root layout with theme provider
├── contexts/
│   └── ThemeContext.tsx        # Theme management context
├── services/
│   └── storage.ts              # AsyncStorage service for progress tracking
├── data/
│   └── questions.json          # Quiz questions database
├── types/
│   └── quiz.ts                 # TypeScript type definitions
└── constants/
    └── colors.ts               # Theme color definitions
```

## How to Use

1. **Select a Category**: Choose from General, History, Geography, Science, Politics, or Tech
2. **Start Quiz**: Tap "Start Quiz" to begin
3. **Answer Questions**: 
   - For multiple choice: Select one of the four options
   - For text input: Type your answer
   - For true/false: Choose True or False
4. **Submit**: Tap "Submit Answer" to check if you're correct
5. **Progress**: Questions are automatically marked as answered and won't repeat
6. **Reset**: Use "Reset Progress" to clear your answers and start over

## Adding More Questions

Edit `data/questions.json` to add more questions. Follow this structure:

```json
{
  "category": [
    {
      "id": "unique_id",
      "question": "Your question here?",
      "type": "multiple|text|boolean",
      "options": ["Option 1", "Option 2", "Option 3", "Option 4"],
      "answer": "Correct answer"
    }
  ]
}
```

## Technologies Used

- React Native
- Expo
- TypeScript
- AsyncStorage
- React Navigation
- Expo Router

## License

This project is open source and available for educational purposes.