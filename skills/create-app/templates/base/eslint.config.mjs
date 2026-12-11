import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import { defineConfig } from 'eslint/config';
import jsxA11y from 'eslint-plugin-jsx-a11y-x';
import reactHooks from 'eslint-plugin-react-hooks';
import tailwindcss from 'eslint-plugin-tailwindcss';
import globals from 'globals';
import { fileURLToPath } from 'node:url';
import tseslint from 'typescript-eslint';

export default defineConfig(
  {
    ignores: [
      'node_modules/**',
      'dist/**',
      'dist-e2e/**',
      'coverage/**',
      '.npm/**',
      'test-results/**',
      'playwright-report/**',
    ],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  { languageOptions: { globals: { ...globals.node } } },
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks, 'jsx-a11y-x': jsxA11y, tailwindcss },
    settings: {
      tailwindcss: {
        /* The full Tailwind entry over the DIAL theme, as Prettier uses it. */
        cssConfigPath: fileURLToPath(
          new URL('./src/styles/tailwind-tooling.css', import.meta.url),
        ),
        /* Replaces the plugin's default list; the kit's mergeClasses builds most class strings. */
        functions: ['mergeClasses', 'classnames', 'clsx', 'cn', 'twMerge'],
      },
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      ...jsxA11y.configs.recommended.rules,
      'no-nested-ternary': 'error',
      'tailwindcss/enforces-canonical-classname': 'error',
      'tailwindcss/no-contradicting-classname': 'error',
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@epam/ai-dial-chat-visualizer-connector',
              message: 'Use @epam/ai-dial-visualizer-connector.',
            },
          ],
          patterns: [
            {
              group: ['@epam/ai-dial-ui-kit'],
              importNamePattern: '^Dial[A-Z]',
              message:
                'Use the Generation 2 component. Document a genuine compatibility gap before adding an exception.',
            },
          ],
        },
      ],
    },
  },
  {
    /*
     * A hand-rolled role="status"/"alert" usually mounts together with its
     * text, so screen readers announce it late or not at all. Kit components
     * that take a role prop are capitalised and not matched.
     */
    files: ['src/**/*.tsx'],
    ignores: ['src/**/*.spec.tsx', 'src/**/tests/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "JSXOpeningElement[name.name=/^[a-z]/] > JSXAttribute[name.name='role'] Literal[value=/^(status|alert)$/]",
          message:
            'Use the kit LiveRegion (always mounted, condition on its children) instead of a raw role="status"/"alert" element.',
        },
      ],
    },
  },
  {
    files: ['src/**/*.spec.{ts,tsx}', 'src/test/**'],
    languageOptions: { globals: { ...globals.browser, ...globals.vitest } },
  },
  {
    /* The fake DIAL Chat host page that end-to-end tests run the embedded app in. */
    files: ['e2e/host/**/*.ts'],
    languageOptions: { globals: globals.browser },
  },
  {
    /* Classic scripts the page loads before the bundle, such as the DIAL theme preload (public/theme-init.js). */
    files: ['public/**/*.js'],
    languageOptions: { sourceType: 'script', globals: globals.browser },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { caughtErrors: 'none' }],
    },
  },
  prettier,
);
