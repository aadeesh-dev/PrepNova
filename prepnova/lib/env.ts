function getEnvVar(key: string, defaultValue?: string): string {
  const value = process.env[key] ?? defaultValue;
  if (value === undefined) {
    throw new Error(
      `Missing required environment variable: ${key}\n` +
      `Please add ${key} to your .env.local file.`
    );
  }
  return value;
}

function getOptionalEnvVar(key: string): string | undefined {
  return process.env[key];
}

export const env = {
  get DATABASE_URL() {
    return getEnvVar('DATABASE_URL');
  },
  get AUTH_SECRET() {
    return process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET ?? '';
  },
  get AUTH_GOOGLE_ID() {
    return getOptionalEnvVar('AUTH_GOOGLE_ID') ?? '';
  },
  get AUTH_GOOGLE_SECRET() {
    return getOptionalEnvVar('AUTH_GOOGLE_SECRET') ?? '';
  },
  get AUTH_URL() {
    return getOptionalEnvVar('AUTH_URL') ?? getOptionalEnvVar('NEXTAUTH_URL');
  },
  get GEMINI_API_KEY() {
    return getOptionalEnvVar('GOOGLE_GENERATIVE_AI_API_KEY') ?? getOptionalEnvVar('GEMINI_API_KEY');
  },
  get OLLAMA_BASE_URL() {
    const dockerUrl = 'http://ollama:11434';
    const localUrl = 'http://localhost:11434';
    return (
      getOptionalEnvVar('OLLAMA_BASE_URL') ??
      (process.env.DOCKER === 'true' ? dockerUrl : localUrl)
    );
  },
  get NODE_ENV() {
    return getEnvVar('NODE_ENV', 'development');
  },
  get NEXT_PUBLIC_APP_URL() {
    return getOptionalEnvVar('NEXT_PUBLIC_APP_URL') ?? 'http://localhost:3000';
  },
  get UPSTASH_REDIS_REST_URL() {
    return getOptionalEnvVar('UPSTASH_REDIS_REST_URL');
  },
  get UPSTASH_REDIS_REST_TOKEN() {
    return getOptionalEnvVar('UPSTASH_REDIS_REST_TOKEN');
  },
} as const;
