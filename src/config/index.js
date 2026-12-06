import { z } from 'zod';

const commaSeparated = z
  .string()
  .default('')
  .transform((value) =>
    value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
  );

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  APP_URL: z.url().default('http://localhost:3000'),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  CORS_ORIGINS: commaSeparated,

  MONGO_URI: z.string().min(1).default('mongodb://localhost:27017/ledgerline'),

  JWT_SECRET: z.string().min(32).default('ledgerline-local-development-signing-key'),
  JWT_TTL: z.string().default('1h'),
  COOKIE_SECRET: z.string().min(32),
  PASSWORD_RESET_TTL_MINUTES: z.coerce.number().int().positive().default(30),
  INVITATION_TTL_DAYS: z.coerce.number().int().positive().default(7),

  S3_ENDPOINT: z.url(),
  S3_PUBLIC_ENDPOINT: z.url(),
  S3_REGION: z.string().default('us-east-1'),
  S3_BUCKET: z.string().min(1),
  S3_ACCESS_KEY_ID: z.string().min(1),
  S3_SECRET_ACCESS_KEY: z.string().min(1),
  UPLOAD_MAX_BYTES: z.coerce
    .number()
    .int()
    .positive()
    .default(10 * 1024 * 1024),

  SMTP_HOST: z.string().min(1),
  SMTP_PORT: z.coerce.number().int().positive().default(1025),
  MAIL_FROM: z.string().default('Ledgerline <billing@ledgerline.local>'),

  OAUTH_CLIENT_ID: z.string().min(1),
  OAUTH_CLIENT_SECRET: z.string().min(1),
  OAUTH_AUTHORIZE_URL: z.url(),
  OAUTH_TOKEN_URL: z.url(),
  OAUTH_USERINFO_URL: z.url(),

  PAYMENTS_API_URL: z.url(),
  PAYMENTS_API_KEY: z.string().min(1),
  PAYMENTS_WEBHOOK_SECRET: z.string().min(16),
});

function loadConfig(env) {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    const problems = result.error.issues.map(
      (issue) => `  ${issue.path.join('.')}: ${issue.message}`,
    );
    console.error(`Invalid environment configuration:\n${problems.join('\n')}`);
    process.exit(1);
  }

  const e = result.data;
  const appUrl = new URL(e.APP_URL);

  return Object.freeze({
    env: e.NODE_ENV,
    isProduction: e.NODE_ENV === 'production',
    log: { level: e.LOG_LEVEL },
    app: {
      port: e.PORT,
      url: appUrl.origin,
      isHttps: appUrl.protocol === 'https:',
      trustProxy: e.TRUST_PROXY,
    },
    cors: { origins: e.CORS_ORIGINS },
    mongo: { uri: e.MONGO_URI },
    auth: {
      jwtSecret: e.JWT_SECRET,
      jwtTtl: e.JWT_TTL,
      cookieSecret: e.COOKIE_SECRET,
      passwordResetTtlMinutes: e.PASSWORD_RESET_TTL_MINUTES,
      invitationTtlDays: e.INVITATION_TTL_DAYS,
    },
    storage: {
      endpoint: e.S3_ENDPOINT,
      publicEndpoint: e.S3_PUBLIC_ENDPOINT,
      region: e.S3_REGION,
      bucket: e.S3_BUCKET,
      accessKeyId: e.S3_ACCESS_KEY_ID,
      secretAccessKey: e.S3_SECRET_ACCESS_KEY,
    },
    uploads: { maxBytes: e.UPLOAD_MAX_BYTES },
    mail: { host: e.SMTP_HOST, port: e.SMTP_PORT, from: e.MAIL_FROM },
    oauth: {
      provider: 'mockid',
      clientId: e.OAUTH_CLIENT_ID,
      clientSecret: e.OAUTH_CLIENT_SECRET,
      authorizeUrl: e.OAUTH_AUTHORIZE_URL,
      tokenUrl: e.OAUTH_TOKEN_URL,
      userInfoUrl: e.OAUTH_USERINFO_URL,
      redirectUri: `${appUrl.origin}/api/v1/auth/oauth/callback`,
    },
    payments: {
      apiUrl: e.PAYMENTS_API_URL,
      apiKey: e.PAYMENTS_API_KEY,
      webhookSecret: e.PAYMENTS_WEBHOOK_SECRET,
    },
  });
}

export const config = loadConfig(process.env);
