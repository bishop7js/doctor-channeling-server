import dotenv from 'dotenv';

dotenv.config();

const parseNumber = (value: string | undefined, fallback: number): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const parseBoolean = (value: string | undefined, fallback: boolean): boolean => {
  if (value === undefined) {
    return fallback;
  }

  return value.trim().toLowerCase() === 'true';
};

const nodeEnv = process.env.NODE_ENV ?? 'development';
const isProductionNodeEnv = nodeEnv === 'production';
const otpHmacSecret = process.env.OTP_HMAC_SECRET ?? (isProductionNodeEnv ? '' : 'dev-otp-secret-change-me');
const allowDevOtpResponse = parseBoolean(process.env.ALLOW_DEV_OTP_RESPONSE, !isProductionNodeEnv);
const jwtAccessTokenSecret = process.env.JWT_ACCESS_TOKEN_SECRET ?? (isProductionNodeEnv ? '' : 'dev-access-secret-change-me');
const jwtRefreshTokenSecret =
  process.env.JWT_REFRESH_TOKEN_SECRET ?? (isProductionNodeEnv ? '' : 'dev-refresh-secret-change-me');
const accessTokenExpiresIn = process.env.JWT_ACCESS_TOKEN_EXPIRES_IN ?? '15m';
const refreshTokenExpiresIn = process.env.JWT_REFRESH_TOKEN_EXPIRES_IN ?? '30d';

if (isProductionNodeEnv && allowDevOtpResponse) {
  throw new Error('ALLOW_DEV_OTP_RESPONSE must be false in production.');
}

if (!otpHmacSecret) {
  throw new Error('OTP_HMAC_SECRET is required.');
}

if (!jwtAccessTokenSecret) {
  throw new Error('JWT_ACCESS_TOKEN_SECRET is required.');
}

if (!jwtRefreshTokenSecret) {
  throw new Error('JWT_REFRESH_TOKEN_SECRET is required.');
}

export const env = {
  nodeEnv,
  appName: process.env.APP_NAME ?? 'PickDoctor',
  serverPort: parseNumber(process.env.SERVER_PORT, 4000),
  apiVersion: process.env.API_VERSION ?? 'v1',
  corsOrigin: process.env.CORS_ORIGIN ?? '*',
  auth: {
    otpHmacSecret,
    allowDevOtpResponse,
    passwordHashRounds: parseNumber(process.env.PASSWORD_HASH_ROUNDS, 12),
    jwtAccessTokenSecret,
    jwtRefreshTokenSecret,
    accessTokenExpiresIn,
    refreshTokenExpiresIn,
  },
  db: {
    host: process.env.DB_HOST ?? '127.0.0.1',
    port: parseNumber(process.env.DB_PORT, 3306),
    user: process.env.DB_USER ?? 'root',
    password: process.env.DB_PASSWORD ?? '',
    database: process.env.DB_NAME ?? 'doctor_db',
    connectionLimit: parseNumber(process.env.DB_CONNECTION_LIMIT, 10),
  },
} as const;

export const isProduction = env.nodeEnv === 'production';
