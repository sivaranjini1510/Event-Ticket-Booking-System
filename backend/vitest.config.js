import { defineConfig } from 'vitest/config';

process.env.AUTH_RATE_LIMIT_MAX = '1000';

export default defineConfig({
  test: {
    hookTimeout: 120_000,
  },
});
