import { parsePhoneNumberFromString } from 'libphonenumber-js';

import { AppError } from '../errors/app-error';
import type {
  DoctorProfilePayload,
  LoginRequestBody,
  PublicRegistrationRole,
  ResendRegistrationOtpRequestBody,
  RegisterRequestBody,
  VerifyRegistrationOtpRequestBody,
} from '../types/auth';
import { PUBLIC_REGISTRATION_ROLES } from '../types/auth';

const USERNAME_PATTERN = /^[a-z0-9._]{3,30}$/;
const OTP_PATTERN = /^\d{6}$/;
const DOCTOR_QUALIFICATIONS_MIN_LENGTH = 2;
const DOCTOR_QUALIFICATIONS_MAX_LENGTH = 500;
const MAX_EXPERIENCE_YEARS = 80;

export const normalizeUsername = (username: string): string => username.trim().toLowerCase();

const isSriLankanMobile = (nationalNumber: string, numberType: string | undefined): boolean => {
  if (numberType === 'MOBILE' || numberType === 'FIXED_LINE_OR_MOBILE') {
    return true;
  }

  // libphonenumber may return undefined type for some valid mobile ranges in LK metadata.
  return /^7\d{8}$/.test(nationalNumber);
};

export const normalizePhoneNumberToE164 = (value: string): string => {
  const cleanedInput = value.trim().replace(/[\s()-]/g, '');

  const parsed = cleanedInput.startsWith('+')
    ? parsePhoneNumberFromString(cleanedInput)
    : parsePhoneNumberFromString(cleanedInput, 'LK');

  const numberType = parsed?.getType();
  const isMobileType = parsed ? isSriLankanMobile(parsed.nationalNumber, numberType) : false;

  if (!parsed || !parsed.isValid() || parsed.country !== 'LK' || !isMobileType) {
    throw new AppError(
      400,
      'INVALID_PHONE_NUMBER',
      'Phone number must be a valid Sri Lankan mobile number (e.g. +94764554578 or 0764554578).',
    );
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
  doctorProfile?: DoctorProfilePayload;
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

  const rawDoctorProfile = payload.doctorProfile;
  let doctorProfile: DoctorProfilePayload | undefined;

  if (role === 'DOCTOR') {
    if (!rawDoctorProfile || typeof rawDoctorProfile !== 'object') {
      throw new AppError(400, 'DOCTOR_PROFILE_REQUIRED', 'Doctor profile details are required for DOCTOR registration.');
    }

    const qualifications = String(rawDoctorProfile.qualifications ?? '').trim();
    const experienceYears = rawDoctorProfile.experienceYears;
    const homeVisitAvailable = rawDoctorProfile.homeVisitAvailable;

    if (!Number.isInteger(experienceYears) || Number(experienceYears) < 0 || Number(experienceYears) > MAX_EXPERIENCE_YEARS) {
      throw new AppError(
        400,
        'INVALID_EXPERIENCE_YEARS',
        `Experience years must be a non-negative integer up to ${MAX_EXPERIENCE_YEARS}.`,
      );
    }

    if (
      qualifications.length < DOCTOR_QUALIFICATIONS_MIN_LENGTH ||
      qualifications.length > DOCTOR_QUALIFICATIONS_MAX_LENGTH
    ) {
      throw new AppError(
        400,
        'INVALID_QUALIFICATIONS',
        `Qualifications must be between ${DOCTOR_QUALIFICATIONS_MIN_LENGTH} and ${DOCTOR_QUALIFICATIONS_MAX_LENGTH} characters.`,
      );
    }

    if (typeof homeVisitAvailable !== 'boolean') {
      throw new AppError(400, 'INVALID_HOME_VISIT_AVAILABLE', 'Home visit availability must be a boolean value.');
    }

    doctorProfile = {
      experienceYears: Number(experienceYears),
      qualifications,
      homeVisitAvailable,
    };
  }

  if (role === 'PATIENT' && rawDoctorProfile !== undefined) {
    throw new AppError(400, 'DOCTOR_PROFILE_NOT_ALLOWED', 'Doctor profile details are only allowed for DOCTOR registration.');
  }

  return {
    username,
    phoneNumber,
    password,
    role,
    doctorProfile,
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

export const validateResendRegistrationOtpPayload = (
  payload: ResendRegistrationOtpRequestBody,
): { phoneNumber: string } => {
  const phoneNumber = normalizePhoneNumberToE164(payload.phoneNumber ?? '');

  return {
    phoneNumber,
  };
};
