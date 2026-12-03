const testEnv: Record<string, string> = {
  DATABASE_URL: 'postgresql://test:test@localhost:5432/gtm_payments_test',
  JWT_SECRET: 'test-jwt-secret',
  JUNTOS_SE_FAZ_BASE_URL: 'https://sandbox.juntossefaz.example',
  JUNTOS_SE_FAZ_API_KEY: 'test-api-key',
  JUNTOS_SE_FAZ_WEBHOOK_SECRET: 'test-webhook-secret',
  JUNTOS_SE_FAZ_TIMEOUT_MS: '10000',
};

for (const [key, value] of Object.entries(testEnv)) {
  if (!process.env[key]) {
    process.env[key] = value;
  }
}
