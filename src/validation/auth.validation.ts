import { parsePhoneNumberFromString } from 'libphonenumber-js';

import { AppError } from '../errors/app-error';
import type {
  LoginRequestBody,
  PublicRegistrationRole,
  RegisterRequestBody,
  VerifyRegistrationOtpRequestBody,
} from '../types/auth';
import { PUBLIC_REGISTRATION_ROLES } from '../types/auth';

const USERNAME_PATTERN = /^[a-z0-9._]{3,30}$/;
const OTP_PATTERN = /^\d{6}$/;

export const normalizeUsername = (username: string): string => username.trim().toLowerCase();

export const normalizePhoneNumberToE164 = (value: string): string => {
  const parsed = parsePhoneNumberFromString(value);

  if (!parsed || !parsed.isValid()) {
    throw new AppError(400, 'INVALID_PHONE_NUMBER', 'Phone number must be a valid E.164 value.');
  }

  return parsed.number;
};

const ensurePublicRole = (role: string): PublicRegistrationRole => {
  const normalizedRole = role.trim().toUpperCase();

  if (normalizedRole === 'ADMIN') {
    throw new AppError(403, 'ROLE_NOT_ALLOWED', 'Public registration does not allow ADMIN role.');
  }

  if (!PUBLIC_REGISTRATION_ROLES.includes(normalizedRole as PublicRegistrationRole)) {
    throw new AppError(400, 'INVALID_ROLE', 'Role must be PATIENT or DOCTOR.');
  }

  return normalizedRole as PublicRegistrationRole;
};

export const validateRegisterPayload = (payload: RegisterRequestBody): {
  username: string;
  phoneNumber: string;
  password: string;
  role: PublicRegistrationRole;
} => {
  const username = normalizeUsername(payload.username ?? '');
  const phoneNumber = normalizePhoneNumberToE164(payload.phoneNumber ?? '');
  const password = payload.password ?? '';
  const role = ensurePublicRole(payload.role ?? '');

  if (!USERNAME_PATTERN.test(username)) {
    throw new AppError(
      400,
      'INVALID_USERNAME',
      'Username must be 3-30 chars and contain only lowercase letters, numbers, dot, or underscore.',
    );
  }

  if (password.length < 8 || password.length > 72) {
    throw new AppError(400, 'INVALID_PASSWORD', 'Password must be between 8 and 72 characters.');
  }

  return {
    username,
    phoneNumber,
    password,
    role,
  };
};

export const validateVerifyRegistrationOtpPayload = (
  payload: VerifyRegistrationOtpRequestBody,
): { phoneNumber: string; otp: string } => {
  const phoneNumber = normalizePhoneNumberToE164(payload.phoneNumber ?? '');
  const otp = (payload.otp ?? '').trim();

  if (!OTP_PATTERN.test(otp)) {
    throw new AppError(400, 'INVALID_OTP', 'OTP must be a 6-digit numeric value.');
  }

  return {
    phoneNumber,
    otp,
  };
};

export const validateLoginPayload = (payload: LoginRequestBody): { username: string; password: string } => {
  const username = normalizeUsername(payload.username ?? '');
  const password = payload.password ?? '';

  if (!USERNAME_PATTERN.test(username)) {
    throw new AppError(400, 'INVALID_CREDENTIALS', 'Invalid username or password.');
  }

  if (password.length < 8 || password.length > 72) {
    throw new AppError(400, 'INVALID_CREDENTIALS', 'Invalid username or password.');
  }

  return {
    username,
    password,
  };
};
