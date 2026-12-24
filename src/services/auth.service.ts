import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { SignOptions } from 'jsonwebtoken';

import { env } from '../config/env';
import { AppError } from '../errors/app-error';
import {
  activateUserPhone,
  backfillPhoneVerificationForActiveUser,
  countRecentRegistrationOtpRequests,
  createDoctorProfile,
  createRegistrationOtp,
  createUser,
  findLoginUserByNormalizedUsername,
  findLatestRegistrationOtpForUser,
  findRoleByName,
  findUserByNormalizedUsername,
  findUserByPhoneNumber,
  invalidateActiveRegistrationOtps,
  markRegistrationOtpAttempt,
  markRegistrationOtpVerified,
  withTransaction,
} from '../repositories/auth.repository';
import type {
  LoginRequestBody,
  LoginResponseData,
  PublicRegistrationRole,
  ResendRegistrationOtpRequestBody,
  ResendRegistrationOtpResponseData,
  RegisterRequestBody,
  RegisterResponseData,
  VerifyRegistrationOtpRequestBody,
  VerifyRegistrationOtpResponseData,
} from '../types/auth';
import { OTP_EXPIRY_SECONDS, OTP_MAX_ATTEMPTS, createOtpHash, generateNumericOtp, isOtpHashMatch } from '../utils/otp';
import {
  validateLoginPayload,
  validateResendRegistrationOtpPayload,
  validateRegisterPayload,
  validateVerifyRegistrationOtpPayload,
} from '../validation/auth.validation';
import { getSmsService } from './sms/sms-service.factory';
import type { SmsService } from './sms/sms.service';

const getExpiryDate = (): Date => new Date(Date.now() + OTP_EXPIRY_SECONDS * 1000);

const isDuplicateEntryError = (error: unknown): error is { code: string; message?: string } => {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === 'ER_DUP_ENTRY'
  );
};

const mapDuplicateEntryToAppError = (error: { message?: string }): AppError => {
  const message = error.message ?? '';

  if (message.includes('username')) {
    return new AppError(409, 'USERNAME_ALREADY_EXISTS', 'Username is already in use.');
  }

  if (message.includes('phone_number')) {
    return new AppError(409, 'PHONE_NUMBER_ALREADY_EXISTS', 'Phone number is already in use.');
  }

  return new AppError(409, 'DUPLICATE_RESOURCE', 'Resource already exists.');
};

const assertRoleExistsForPublicRegistration = async (roleName: PublicRegistrationRole): Promise<void> => {
  await withTransaction(async (connection) => {
    const role = await findRoleByName(roleName, connection);

    if (!role) {
      throw new AppError(400, 'INVALID_ROLE', 'Requested role is not available.');
    }
  });
};

const issueRegistrationOtp = async (
  userId: number,
  phoneNumber: string,
  smsService: SmsService,
): Promise<{ otp: string; expiresInSeconds: number }> => {
  const otp = generateNumericOtp();
  const otpHash = createOtpHash({
    userId,
    phoneNumber,
    otp,
    purpose: 'REGISTRATION',
  });
  const expiresAt = getExpiryDate();

  await withTransaction(async (connection) => {
    await invalidateActiveRegistrationOtps(userId, connection);
    await createRegistrationOtp(
      {
        userId,
        phoneNumber,
        otpHash,
        expiresAt,
      },
      connection,
    );
  });

  await smsService.sendOtpMessage({
    phoneNumber,
    otp,
    purpose: 'REGISTRATION',
  });

  return {
    otp,
    expiresInSeconds: OTP_EXPIRY_SECONDS,
  };
};

const OTP_RESEND_COOLDOWN_SECONDS = env.auth.otpResendCooldownSeconds;
const OTP_RESEND_WINDOW_SECONDS = env.auth.otpResendWindowSeconds;
const OTP_RESEND_MAX_PER_WINDOW = env.auth.otpResendMaxPerWindow;

const generateAuthTokens = (params: {
  userId: number;
  username: string;
  role: PublicRegistrationRole;
}): { accessToken: string; refreshToken: string } => {
  const accessTokenExpiresIn = env.auth.accessTokenExpiresIn as SignOptions['expiresIn'];
  const refreshTokenExpiresIn = env.auth.refreshTokenExpiresIn as SignOptions['expiresIn'];

  const accessToken = jwt.sign(
    {
      sub: String(params.userId),
      username: params.username,
      role: params.role,
      type: 'access',
    },
    env.auth.jwtAccessTokenSecret,
    {
      expiresIn: accessTokenExpiresIn,
    },
  );

  const refreshToken = jwt.sign(
    {
      sub: String(params.userId),
      role: params.role,
      type: 'refresh',
    },
    env.auth.jwtRefreshTokenSecret,
    {
      expiresIn: refreshTokenExpiresIn,
    },
  );

  return {
    accessToken,
    refreshToken,
  };
};

export const loginUser = async (payload: LoginRequestBody): Promise<LoginResponseData> => {
  const validated = validateLoginPayload(payload);

  return withTransaction(async (connection) => {
    const user = await findLoginUserByNormalizedUsername(validated.username, connection);

    if (!user) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid username or password.');
    }

    const isPasswordValid = await bcrypt.compare(validated.password, user.passwordHash);

    if (!isPasswordValid) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid username or password.');
    }

    if (user.status !== 'ACTIVE') {
      throw new AppError(403, 'ACCOUNT_NOT_ACTIVE', 'Account is not active. Complete verification first.');
    }

    if (!user.phoneVerifiedAt) {
      await backfillPhoneVerificationForActiveUser(user.id, connection);
    }

    if (user.roleName !== 'PATIENT' && user.roleName !== 'DOCTOR') {
      throw new AppError(403, 'ROLE_NOT_ALLOWED', 'This role is not allowed for mobile login.');
    }

    const tokens = generateAuthTokens({
      userId: user.id,
      username: user.username,
      role: user.roleName,
    });

    return {
      userId: user.id,
      username: user.username,
      role: user.roleName,
      status: user.status,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  });
};

export const registerUser = async (
  payload: RegisterRequestBody,
  smsService: SmsService = getSmsService(),
): Promise<RegisterResponseData> => {
  const validated = validateRegisterPayload(payload);
  await assertRoleExistsForPublicRegistration(validated.role);

  let userId: number;

  try {
    userId = await withTransaction(async (connection) => {
      const existingUsername = await findUserByNormalizedUsername(validated.username, connection);

      if (existingUsername) {
        throw new AppError(409, 'USERNAME_ALREADY_EXISTS', 'Username is already in use.');
      }

      const existingPhone = await findUserByPhoneNumber(validated.phoneNumber, connection);

      if (existingPhone) {
        throw new AppError(409, 'PHONE_NUMBER_ALREADY_EXISTS', 'Phone number is already in use.');
      }

      const role = await findRoleByName(validated.role, connection);

      if (!role) {
        throw new AppError(400, 'INVALID_ROLE', 'Requested role is not available.');
      }

      const passwordHash = await bcrypt.hash(validated.password, env.auth.passwordHashRounds);

      const newUserId = await createUser(
        {
          roleId: role.id,
          username: validated.username,
          passwordHash,
          phoneNumber: validated.phoneNumber,
          status: 'PENDING_VERIFICATION',
        },
        connection,
      );

      if (validated.role === 'DOCTOR' && validated.doctorProfile) {
        await createDoctorProfile(
          {
            userId: newUserId,
            doctorProfile: validated.doctorProfile,
          },
          connection,
        );
      }

      return newUserId;
    });
  } catch (error) {
    if (isDuplicateEntryError(error)) {
      throw mapDuplicateEntryToAppError(error);
    }

    throw error;
  }

  const otpResult = await issueRegistrationOtp(userId, validated.phoneNumber, smsService);

  return {
    userId,
    username: validated.username,
    phoneNumber: validated.phoneNumber,
    role: validated.role,
    status: 'PENDING_VERIFICATION',
    otpExpiresInSeconds: otpResult.expiresInSeconds,
    ...(env.auth.allowDevOtpResponse ? { devOtp: otpResult.otp } : {}),
  };
};

export const verifyRegistrationOtp = async (
  payload: VerifyRegistrationOtpRequestBody,
): Promise<VerifyRegistrationOtpResponseData> => {
  const validated = validateVerifyRegistrationOtpPayload(payload);

  return withTransaction(async (connection) => {
    const user = await findUserByPhoneNumber(validated.phoneNumber, connection, true);

    if (!user) {
      throw new AppError(400, 'OTP_INVALID', 'Invalid OTP or phone number.');
    }

    const otpRecord = await findLatestRegistrationOtpForUser(user.id, validated.phoneNumber, connection, true);

    if (!otpRecord) {
      throw new AppError(400, 'OTP_INVALID', 'Invalid OTP or phone number.');
    }

    if (otpRecord.verifiedAt) {
      throw new AppError(400, 'OTP_ALREADY_USED', 'OTP has already been used.');
    }

    if (otpRecord.invalidatedAt) {
      throw new AppError(400, 'OTP_INVALIDATED', 'OTP is no longer valid.');
    }

    if (otpRecord.expiresAt.getTime() < Date.now()) {
      await markRegistrationOtpAttempt(otpRecord.id, true, connection);
      throw new AppError(400, 'OTP_EXPIRED', 'OTP has expired.');
    }

    if (otpRecord.attempts >= OTP_MAX_ATTEMPTS) {
      throw new AppError(400, 'OTP_ATTEMPTS_EXCEEDED', 'Maximum OTP verification attempts exceeded.');
    }

    const isMatch = isOtpHashMatch({
      userId: user.id,
      phoneNumber: validated.phoneNumber,
      otp: validated.otp,
      purpose: 'REGISTRATION',
      storedHash: otpRecord.otpHash,
    });

    if (!isMatch) {
      const nextAttempts = otpRecord.attempts + 1;
      await markRegistrationOtpAttempt(otpRecord.id, nextAttempts >= OTP_MAX_ATTEMPTS, connection);

      if (nextAttempts >= OTP_MAX_ATTEMPTS) {
        throw new AppError(400, 'OTP_ATTEMPTS_EXCEEDED', 'Maximum OTP verification attempts exceeded.');
      }

      throw new AppError(400, 'OTP_INVALID', 'Invalid OTP or phone number.');
    }

    const verified = await markRegistrationOtpVerified(otpRecord.id, connection);

    if (!verified) {
      throw new AppError(409, 'OTP_ALREADY_USED', 'OTP has already been used.');
    }

    await activateUserPhone(user.id, connection);

    const phoneVerifiedAt = new Date().toISOString();

    return {
      userId: user.id,
      phoneNumber: validated.phoneNumber,
      status: 'ACTIVE',
      phoneVerifiedAt,
    };
  });
};

export const resendRegistrationOtp = async (
  payload: ResendRegistrationOtpRequestBody,
  smsService: SmsService = getSmsService(),
): Promise<ResendRegistrationOtpResponseData> => {
  const validated = validateResendRegistrationOtpPayload(payload);

  return withTransaction(async (connection) => {
    const user = await findUserByPhoneNumber(validated.phoneNumber, connection, true);

    if (!user) {
      throw new AppError(404, 'REGISTRATION_NOT_FOUND', 'No registration found for this phone number.');
    }

    if (user.status === 'ACTIVE') {
      throw new AppError(409, 'ACCOUNT_ALREADY_ACTIVE', 'This account is already active. Please log in.');
    }

    if (user.status !== 'PENDING_VERIFICATION') {
      throw new AppError(403, 'ACCOUNT_NOT_ELIGIBLE_FOR_OTP', 'This account is not eligible for OTP resend.');
    }

    const latestOtp = await findLatestRegistrationOtpForUser(user.id, validated.phoneNumber, connection, true);

    if (latestOtp) {
      const elapsedSeconds = Math.floor((Date.now() - latestOtp.createdAt.getTime()) / 1000);

      if (elapsedSeconds < OTP_RESEND_COOLDOWN_SECONDS) {
        const remaining = OTP_RESEND_COOLDOWN_SECONDS - elapsedSeconds;
        throw new AppError(
          429,
          'OTP_RESEND_COOLDOWN',
          `Please wait ${remaining} seconds before requesting another OTP.`,
        );
      }
    }

    const windowStart = new Date(Date.now() - OTP_RESEND_WINDOW_SECONDS * 1000);
    const recentRequestCount = await countRecentRegistrationOtpRequests(user.id, windowStart, connection);

    if (recentRequestCount >= OTP_RESEND_MAX_PER_WINDOW) {
      throw new AppError(
        429,
        'OTP_RESEND_RATE_LIMITED',
        'Too many OTP requests. Please try again later.',
      );
    }

    const otpResult = await issueRegistrationOtp(user.id, validated.phoneNumber, smsService);

    return {
      userId: user.id,
      phoneNumber: validated.phoneNumber,
      status: 'PENDING_VERIFICATION',
      otpExpiresInSeconds: otpResult.expiresInSeconds,
      cooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
      ...(env.auth.allowDevOtpResponse ? { devOtp: otpResult.otp } : {}),
    };
  });
};

export const regenerateRegistrationOtpForTesting = async (
  params: { userId: number; phoneNumber: string },
): Promise<{ otp: string; expiresInSeconds: number }> => {
  if (!env.auth.allowDevOtpResponse) {
    throw new AppError(403, 'DEV_OTP_DISABLED', 'Development OTP mode is disabled.');
  }

  return issueRegistrationOtp(params.userId, params.phoneNumber, getSmsService());
};
