export interface RuntimeEnvironment {
  NODE_ENV: 'development' | 'test' | 'production';
  JWT_ACCESS_SECRET: string;
  JWT_ISSUER: string;
  JWT_AUDIENCE: string;
  JWT_ACCESS_TTL_SECONDS: number;
  AUTH_REFRESH_TTL_DAYS: number;
  CORS_ORIGINS: string[];
  TRUST_PROXY_HOPS: number;
  ZARINPAL_ENABLED: boolean;
  ZARINPAL_SANDBOX: boolean;
  ZARINPAL_MERCHANT_ID: string | null;
  ZARINPAL_CALLBACK_URL: string | null;
}

function booleanSetting(config: Record<string, unknown>, name: string, fallback: boolean): boolean {
  const raw = config[name];
  if (raw === undefined || raw === '') return fallback;
  if (raw === 'true' || raw === true) return true;
  if (raw === 'false' || raw === false) return false;
  throw new Error(`${name} must be true or false.`);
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

export function validateEnvironment(raw: Record<string, unknown>): RuntimeEnvironment {
  const nodeEnv = (raw.NODE_ENV ?? 'development') as string;
  if (!['development', 'test', 'production'].includes(nodeEnv)) {
    throw new Error('NODE_ENV must be development, test, or production.');
  }

  const accessSecret = typeof raw.JWT_ACCESS_SECRET === 'string' ? raw.JWT_ACCESS_SECRET : '';
  if (Buffer.byteLength(accessSecret, 'utf8') < 32) {
    throw new Error('JWT_ACCESS_SECRET must contain at least 32 bytes.');
  }

  const originsValue =
    typeof raw.CORS_ORIGINS === 'string' ? raw.CORS_ORIGINS : 'http://localhost:3000';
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

  const zarinpalEnabled = booleanSetting(raw, 'ZARINPAL_ENABLED', false);
  const zarinpalSandbox = booleanSetting(raw, 'ZARINPAL_SANDBOX', true);
  const zarinpalMerchantId =
    typeof raw.ZARINPAL_MERCHANT_ID === 'string' && raw.ZARINPAL_MERCHANT_ID.trim()
      ? raw.ZARINPAL_MERCHANT_ID.trim()
      : null;
  const zarinpalCallbackUrl =
    typeof raw.ZARINPAL_CALLBACK_URL === 'string' && raw.ZARINPAL_CALLBACK_URL.trim()
      ? raw.ZARINPAL_CALLBACK_URL.trim()
      : null;

  if (zarinpalEnabled && (!zarinpalMerchantId || !zarinpalCallbackUrl)) {
    throw new Error(
      'ZARINPAL_MERCHANT_ID and ZARINPAL_CALLBACK_URL are required when ZARINPAL_ENABLED is true.',
    );
  }
  if (zarinpalCallbackUrl) {
    let callback: URL;
    try {
      callback = new URL(zarinpalCallbackUrl);
    } catch {
      throw new Error('ZARINPAL_CALLBACK_URL must be a valid absolute URL.');
    }
    if (
      !['http:', 'https:'].includes(callback.protocol) ||
      callback.username ||
      callback.password
    ) {
      throw new Error('ZARINPAL_CALLBACK_URL must use HTTP(S) and contain no credentials.');
    }
    if (nodeEnv === 'production' && callback.protocol !== 'https:') {
      throw new Error('Production ZARINPAL_CALLBACK_URL must use HTTPS.');
    }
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
    ZARINPAL_ENABLED: zarinpalEnabled,
    ZARINPAL_SANDBOX: zarinpalSandbox,
    ZARINPAL_MERCHANT_ID: zarinpalMerchantId,
    ZARINPAL_CALLBACK_URL: zarinpalCallbackUrl,
  };
}
