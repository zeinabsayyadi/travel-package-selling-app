export interface RuntimeEnvironment {
  NODE_ENV: 'development' | 'test' | 'production';
  JWT_ACCESS_SECRET: string;
  JWT_ISSUER: string;
  JWT_AUDIENCE: string;
  JWT_ACCESS_TTL_SECONDS: number;
  AUTH_REFRESH_TTL_DAYS: number;
  CORS_ORIGINS: string[];
  TRUST_PROXY_HOPS: number;
}

function integerSetting(
  config: Record<string, unknown>,
  name: string,
  fallback: number,
  min: number,
  max: number,
): number {
  const raw = config[name];
  const value = raw === undefined || raw === '' ? fallback : Number(raw);

  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new Error(`${name} must be an integer from ${min} to ${max}.`);
  }

  return value;
}

export function validateEnvironment(
  raw: Record<string, unknown>,
): RuntimeEnvironment {
  const nodeEnv = (raw.NODE_ENV ?? 'development') as string;
  if (!['development', 'test', 'production'].includes(nodeEnv)) {
    throw new Error('NODE_ENV must be development, test, or production.');
  }

  const accessSecret = typeof raw.JWT_ACCESS_SECRET === 'string'
    ? raw.JWT_ACCESS_SECRET
    : '';
  if (Buffer.byteLength(accessSecret, 'utf8') < 32) {
    throw new Error('JWT_ACCESS_SECRET must contain at least 32 bytes.');
  }

  const originsValue = typeof raw.CORS_ORIGINS === 'string'
    ? raw.CORS_ORIGINS
    : 'http://localhost:3000';
  const corsOrigins = originsValue.split(',').map((origin) => origin.trim());
  if (corsOrigins.length === 0 || corsOrigins.some((origin) => !origin)) {
    throw new Error('CORS_ORIGINS must contain one or more explicit origins.');
  }
  for (const origin of corsOrigins) {
    let parsed: URL;
    try {
      parsed = new URL(origin);
    } catch {
      throw new Error('CORS_ORIGINS must contain valid absolute origins.');
    }
    if (parsed.origin !== origin || parsed.pathname !== '/' || parsed.search || parsed.hash) {
      throw new Error('CORS_ORIGINS entries must be origins without paths or query strings.');
    }
    if (nodeEnv === 'production' && parsed.protocol !== 'https:') {
      throw new Error('Production CORS origins must use HTTPS.');
    }
  }

  const issuer = typeof raw.JWT_ISSUER === 'string' ? raw.JWT_ISSUER.trim() : '';
  const audience = typeof raw.JWT_AUDIENCE === 'string' ? raw.JWT_AUDIENCE.trim() : '';
  if (!issuer || !audience) {
    throw new Error('JWT_ISSUER and JWT_AUDIENCE are required.');
  }

  return {
    NODE_ENV: nodeEnv as RuntimeEnvironment['NODE_ENV'],
    JWT_ACCESS_SECRET: accessSecret,
    JWT_ISSUER: issuer,
    JWT_AUDIENCE: audience,
    JWT_ACCESS_TTL_SECONDS: integerSetting(raw, 'JWT_ACCESS_TTL_SECONDS', 600, 60, 900),
    AUTH_REFRESH_TTL_DAYS: integerSetting(raw, 'AUTH_REFRESH_TTL_DAYS', 30, 1, 90),
    CORS_ORIGINS: corsOrigins,
    TRUST_PROXY_HOPS: integerSetting(raw, 'TRUST_PROXY_HOPS', 0, 0, 5),
  };
}
