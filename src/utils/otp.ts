import crypto from 'node:crypto';

import { env } from '../config/env';

export const OTP_EXPIRY_SECONDS = 5 * 60;
export const OTP_MAX_ATTEMPTS = 5;

export const generateNumericOtp = (): string => crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');

export const createOtpHash = (params: {
  userId: number;
  phoneNumber: string;
  otp: string;
  purpose: 'REGISTRATION';
}): string => {
  const payload = `${params.purpose}:${params.userId}:${params.phoneNumber}:${params.otp}`;
  return crypto.createHmac('sha256', env.auth.otpHmacSecret).update(payload).digest('hex');
};

export const isOtpHashMatch = (params: {
  userId: number;
  phoneNumber: string;
  otp: string;
  purpose: 'REGISTRATION';
  storedHash: string;
}): boolean => {
  const calculatedHash = createOtpHash({
    userId: params.userId,
    phoneNumber: params.phoneNumber,
    otp: params.otp,
    purpose: params.purpose,
  });

  const left = Buffer.from(calculatedHash, 'hex');
  const right = Buffer.from(params.storedHash, 'hex');

  if (left.length !== right.length) {
    return false;
  }

  return crypto.timingSafeEqual(left, right);
};
