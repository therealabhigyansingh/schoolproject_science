// @ts-check
import tsPlugin from '@typescript-eslint/eslint-plugin';
import tsParser from '@typescript-eslint/parser';
import reactHooksPlugin from 'eslint-plugin-react-hooks';

/**
 * Determinism contract (PLAN.md §4.2): simulation-core code may only use
 * the seeded Prng for randomness and simulation time (elapsed/dt) for time.
 * `Math.random`, `Date.now`, and `performance.now` are banned inside
 * engines, the kernel's world/sim modules, and sims/ — the loop/render
 * boundary (RafDriver, useSimulationLoop) is explicitly exempt since that
 * is where real wall-clock time is deliberately allowed to enter the
 * system, on its way to becoming a fixed simulation `dt`.
 */
const determinismRules = {
  'no-restricted-properties': [
    'error',
    {
      object: 'Math',
      property: 'random',
      message: 'Use the seeded Prng from @sci/core-math instead of Math.random() — simulation state must be deterministic (PLAN.md §4.2).',
    },
    {
      object: 'Date',
      property: 'now',
      message: 'Simulation code must not read wall-clock time. Use simulation time (elapsed/dt) instead (PLAN.md §4.2).',
    },
    {
      object: 'performance',
      property: 'now',
      message: 'Simulation code must not read wall-clock time. Use simulation time (elapsed/dt) instead (PLAN.md §4.2).',
    },
  ],
};

export default [
  {
    ignores: ['**/dist/**', '**/node_modules/**', '**/*.d.ts'],
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        ecmaFeatures: { jsx: true },
      },
    },
    plugins: {
      '@typescript-eslint': tsPlugin,
      'react-hooks': reactHooksPlugin,
    },
    rules: {
      ...tsPlugin.configs.recommended.rules,
      ...reactHooksPlugin.configs.recommended.rules,
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
      'no-restricted-globals': [
        'error',
        { name: 'localStorage', message: 'Access storage via an explicit adapter, not directly.' },
      ],
    },
  },
  {
    files: [
      'packages/engine-*/src/**/*.ts',
      'packages/kernel/src/sim/**/*.ts',
      'packages/kernel/src/world/**/*.ts',
      'packages/kernel/src/scene/**/*.ts',
      'sims/**/*.ts',
      'sims/**/*.tsx',
    ],
    rules: determinismRules,
  },
];
