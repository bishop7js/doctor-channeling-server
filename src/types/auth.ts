export const PUBLIC_REGISTRATION_ROLES = ['PATIENT', 'DOCTOR'] as const;

export type PublicRegistrationRole = (typeof PUBLIC_REGISTRATION_ROLES)[number];

export type RegisterRequestBody = {
  username: string;
  phoneNumber: string;
  password: string;
  role: string;
  doctorProfile?: {
    experienceYears?: number;
    qualifications?: string;
    homeVisitAvailable?: boolean;
  };
};

export type LoginRequestBody = {
  username: string;
  password: string;
};

export type LoginResponseData = {
  userId: number;
  username: string;
  role: PublicRegistrationRole;
  status: UserStatus;
  accessToken: string;
  refreshToken: string;
};

export type ResendRegistrationOtpRequestBody = {
  phoneNumber: string;
};

export type ResendRegistrationOtpResponseData = {
  userId: number;
  phoneNumber: string;
  status: 'PENDING_VERIFICATION';
  otpExpiresInSeconds: number;
  cooldownSeconds: number;
  devOtp?: string;
};

export type RegisterResponseData = {
  userId: number;
  username: string;
  phoneNumber: string;
  role: PublicRegistrationRole;
  status: 'PENDING_VERIFICATION';
  otpExpiresInSeconds: number;
  devOtp?: string;
};

export type VerifyRegistrationOtpRequestBody = {
  phoneNumber: string;
  otp: string;
};

export type VerifyRegistrationOtpResponseData = {
  userId: number;
  phoneNumber: string;
  status: 'ACTIVE';
  phoneVerifiedAt: string;
};

export type RoleRecord = {
  id: number;
  name: string;
};

export type UserRecord = {
  id: number;
  roleId: number;
  username: string;
  passwordHash: string;
  phoneNumber: string;
  phoneVerifiedAt: Date | null;
  status: UserStatus;
};

export type DoctorProfilePayload = {
  experienceYears: number;
  qualifications: string;
  homeVisitAvailable: boolean;
};

export type DoctorProfileRecord = {
  id: number;
  userId: number;
  experienceYears: number;
  qualifications: string;
  homeVisitAvailable: boolean;
};

export type UserStatus = 'PENDING_VERIFICATION' | 'ACTIVE' | 'SUSPENDED';

export type LoginUserRecord = UserRecord & {
  roleName: string;
};

export type OtpVerificationRecord = {
  id: number;
  userId: number;
  phoneNumber: string;
  otpHash: string;
  purpose: 'REGISTRATION' | 'PASSWORD_RESET';
  expiresAt: Date;
  attempts: number;
  verifiedAt: Date | null;
  invalidatedAt: Date | null;
  createdAt: Date;
};
