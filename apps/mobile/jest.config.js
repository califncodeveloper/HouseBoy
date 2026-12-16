/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  testMatch: ['<rootDir>/tests/**/*.test.ts', '<rootDir>/tests/**/*.test.tsx'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '\\.(png|jpe?g|webp|gif)$': '<rootDir>/tests/mocks/file.js',
    '^expo-notifications$': '<rootDir>/tests/mocks/expo-notifications.ts',
    '^@expo/vector-icons$': '<rootDir>/tests/mocks/vector-icons.ts',
    '^react-native-webview$': '<rootDir>/tests/mocks/react-native-webview.ts',
    '^expo-location$': '<rootDir>/tests/mocks/expo-location.ts',
    '^expo-speech$': '<rootDir>/tests/mocks/expo-speech.ts',
    '^expo-audio$': '<rootDir>/tests/mocks/expo-audio.ts',
    '^react-native$': '<rootDir>/tests/mocks/react-native.ts',
    '^@react-native-async-storage/async-storage$': '<rootDir>/tests/mocks/async-storage.ts',
  },
  transform: {
    '^.+\\.tsx?$': [
      'ts-jest',
      {
        tsconfig: 'tsconfig.json',
      },
    ],
  },
  verbose: true,
  clearMocks: true,
};
