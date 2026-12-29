// Pruebas con PostgreSQL real, siempre sobre una base cuyo nombre termina en _test
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  testMatch: ['<rootDir>/tests/integration/**/*.test.ts'],
  globalSetup: '<rootDir>/tests/integration/globalSetup.ts',
  // Los archivos comparten la misma base: se ejecutan de uno en uno
  maxWorkers: 1,
  testTimeout: 30_000,
};
