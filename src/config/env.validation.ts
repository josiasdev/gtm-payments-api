const REQUIRED_ENV_VARS = [
  'DATABASE_URL',
  'JWT_SECRET',
  'JUNTOS_SE_FAZ_BASE_URL',
  'JUNTOS_SE_FAZ_API_KEY',
  'JUNTOS_SE_FAZ_WEBHOOK_SECRET',
] as const;

export function validate(config: Record<string, unknown>) {
  const missing = REQUIRED_ENV_VARS.filter((key) => {
    const value = config[key];
    return typeof value !== 'string' || value.trim().length === 0;
  });

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}`,
    );
  }

  return config;
}
