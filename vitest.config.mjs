import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        environment: 'jsdom',
        include: ['src/*/assets/test/**/*.test.js'],
        restoreMocks: true,
    },
});
