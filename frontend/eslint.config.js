import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist', 'coverage']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      // react-hook-form expose watch(), que le compilateur React ne sait pas
      // mémoïser : l'avertissement est connu et sans effet pour nous.
      'react-hooks/incompatible-library': 'off',
      // Pas de console.log oublié en production (risque de fuite de données saisies).
      'no-console': ['error', { allow: ['warn', 'error'] }],
    },
  },
  {
    // Tests et scripts Node : globales de Vitest et de Node.
    files: ['**/*.test.{js,jsx}', 'src/test/**', 'scripts/**', '*.config.js'],
    languageOptions: { globals: { ...globals.node, ...globals.vitest } },
    rules: { 'no-console': 'off', 'react-refresh/only-export-components': 'off' },
  },
])
