import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    setupFiles: ['./test-setup.ts'],
    include: ['packages/*/src/**/*.test.ts', 'packages/*/src/**/*.test.tsx', 'apps/*/src/**/*.test.ts', 'apps/*/src/**/*.test.tsx'],
    passWithNoTests: true,
    // Component render-smoke tests opt into jsdom per-file via a
    // `// @vitest-environment jsdom` pragma — everything else (the vast
    // majority: pure engine/kernel logic) stays on the faster node
    // environment, which is also what the determinism/property tests need.
  },
});
