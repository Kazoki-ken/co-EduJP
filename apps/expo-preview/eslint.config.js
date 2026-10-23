const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    files: ['*.js', 'scripts/**/*.cjs'],
    languageOptions: { globals: { __dirname: 'readonly', __filename: 'readonly', Buffer: 'readonly' } },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      // Screen loaders intentionally start an async request in an effect.
      'react-hooks/set-state-in-effect': 'off',
      // Game rounds use a timer and fresh randomized choices by design.
      'react-hooks/purity': 'off',
      // React Native Animated values and game timers live in refs.
      'react-hooks/refs': 'off',
    },
  },
  { ignores: ['dist/**', '.expo/**', 'android/**', 'ios/**'] },
]);
