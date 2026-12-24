import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

export default defineConfig([
    globalIgnores(['build']),
    js.configs.recommended,
    reactHooks.configs.flat.recommended,
    {
        files: ['src/**/*.{js,jsx}'],
        languageOptions: {
            globals: globals.browser,
            parserOptions: { ecmaFeatures: { jsx: true } }
        }
    },
    {
        files: ['*.config.js'],
        languageOptions: { globals: globals.node }
    }
]);
