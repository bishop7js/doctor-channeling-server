import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';

import { getDbPool } from '../config/database';
import type {
  DoctorProfilePayload,
  LoginUserRecord,
  OtpVerificationRecord,
  PublicRegistrationRole,
  RoleRecord,
  UserRecord,
} from '../types/auth';

type RoleRow = RowDataPacket & {
  id: number;
  name: string;
};

type UserRow = RowDataPacket & {
  id: number;
  role_id: number;
  username: string;
  password_hash: string;
  phone_number: string;
  phone_verified_at: Date | null;
  status: 'PENDING_VERIFICATION' | 'ACTIVE' | 'SUSPENDED';
};

type LoginUserRow = UserRow & {
  role_name: string;
};

type OtpRow = RowDataPacket & {
  id: number;
  user_id: number;
  phone_number: string;
  otp_hash: string;
  purpose: 'REGISTRATION' | 'PASSWORD_RESET';
  expires_at: Date;
  attempts: number;
  verified_at: Date | null;
  invalidated_at: Date | null;
  created_at: Date;
};

const toRoleRecord = (row: RoleRow): RoleRecord => ({
  id: row.id,
  name: row.name,
});

const toUserRecord = (row: UserRow): UserRecord => ({
  id: row.id,
  roleId: row.role_id,
  username: row.username,
  passwordHash: row.password_hash,
  phoneNumber: row.phone_number,
  phoneVerifiedAt: row.phone_verified_at,
  status: row.status,
});

const toLoginUserRecord = (row: LoginUserRow): LoginUserRecord => ({
  ...toUserRecord(row),
  roleName: row.role_name,
});

const toOtpRecord = (row: OtpRow): OtpVerificationRecord => ({
  id: row.id,
  userId: row.user_id,
  phoneNumber: row.phone_number,
  otpHash: row.otp_hash,
  purpose: row.purpose,
  expiresAt: row.expires_at,
  attempts: row.attempts,
  verifiedAt: row.verified_at,
  invalidatedAt: row.invalidated_at,
  createdAt: row.created_at,
});

export const withTransaction = async <T>(
  operation: (connection: PoolConnection) => Promise<T>,
): Promise<T> => {
  const connection = await getDbPool().getConnection();

  try {
    await connection.beginTransaction();
    const result = await operation(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
};

export const findRoleByName = async (
  roleName: PublicRegistrationRole,
  connection: PoolConnection,
): Promise<RoleRecord | null> => {
  const [rows] = await connection.query<RoleRow[]>(
    `SELECT id, name
     FROM roles
     WHERE name = ?
     LIMIT 1`,
    [roleName],
  );

  if (!rows.length) {
    return null;
  }

  return toRoleRecord(rows[0]);
};

export const findUserByNormalizedUsername = async (
  username: string,
  connection: PoolConnection,
): Promise<UserRecord | null> => {
  const [rows] = await connection.query<UserRow[]>(
    `SELECT id, role_id, username, password_hash, phone_number, phone_verified_at, status
     FROM users
     WHERE LOWER(username) = LOWER(?)
     LIMIT 1`,
    [username],
  );

  if (!rows.length) {
    return null;
  }

  return toUserRecord(rows[0]);
};

export const findLoginUserByNormalizedUsername = async (
  username: string,
  connection: PoolConnection,
): Promise<LoginUserRecord | null> => {
  const [rows] = await connection.query<LoginUserRow[]>(
    `SELECT u.id, u.role_id, u.username, u.password_hash, u.phone_number, u.phone_verified_at, u.status, r.name AS role_name
     FROM users u
     INNER JOIN roles r ON r.id = u.role_id
     WHERE LOWER(u.username) = LOWER(?)
     LIMIT 1`,
    [username],
  );

  if (!rows.length) {
    return null;
  }

  return toLoginUserRecord(rows[0]);
};

export const findUserByPhoneNumber = async (
  phoneNumber: string,
  connection: PoolConnection,
  forUpdate = false,
): Promise<UserRecord | null> => {
  const lockClause = forUpdate ? ' FOR UPDATE' : '';

  const [rows] = await connection.query<UserRow[]>(
    `SELECT id, role_id, username, password_hash, phone_number, phone_verified_at, status
     FROM users
     WHERE phone_number = ?
     LIMIT 1${lockClause}`,
    [phoneNumber],
  );

  if (!rows.length) {
    return null;
  }

  return toUserRecord(rows[0]);
};

export const createUser = async (
  params: {
    roleId: number;
    username: string;
    passwordHash: string;
    phoneNumber: string;
    status: 'PENDING_VERIFICATION';
  },
  connection: PoolConnection,
): Promise<number> => {
  const [result] = await connection.execute<ResultSetHeader>(
    `INSERT INTO users (role_id, username, password_hash, phone_number, status)
     VALUES (?, ?, ?, ?, ?)`,
    [params.roleId, params.username, params.passwordHash, params.phoneNumber, params.status],
  );

  return result.insertId;
};

export const createDoctorProfile = async (
  params: {
    userId: number;
    doctorProfile: DoctorProfilePayload;
  },
  connection: PoolConnection,
): Promise<number> => {
  const [result] = await connection.execute<ResultSetHeader>(
    `INSERT INTO doctor_profiles (user_id, experience_years, qualifications, home_visit_available)
     VALUES (?, ?, ?, ?)`,
    [
      params.userId,
      params.doctorProfile.experienceYears,
      params.doctorProfile.qualifications,
      params.doctorProfile.homeVisitAvailable ? 1 : 0,
    ],
  );

  return result.insertId;
};

export const invalidateActiveRegistrationOtps = async (
  userId: number,
  connection: PoolConnection,
): Promise<void> => {
  await connection.execute<ResultSetHeader>(
    `UPDATE otp_verifications
     SET invalidated_at = NOW()
     WHERE user_id = ?
       AND purpose = 'REGISTRATION'
       AND verified_at IS NULL
       AND invalidated_at IS NULL`,
    [userId],
  );
};

export const createRegistrationOtp = async (
  params: {
    userId: number;
    phoneNumber: string;
    otpHash: string;
    expiresAt: Date;
  },
  connection: PoolConnection,
): Promise<number> => {
  const [result] = await connection.execute<ResultSetHeader>(
    `INSERT INTO otp_verifications (user_id, phone_number, otp_hash, purpose, expires_at)
     VALUES (?, ?, ?, 'REGISTRATION', ?)`,
    [params.userId, params.phoneNumber, params.otpHash, params.expiresAt],
  );

  return result.insertId;
};

export const findLatestRegistrationOtpForUser = async (
  userId: number,
  phoneNumber: string,
  connection: PoolConnection,
  forUpdate = false,
): Promise<OtpVerificationRecord | null> => {
  const lockClause = forUpdate ? ' FOR UPDATE' : '';

  const [rows] = await connection.query<OtpRow[]>(
    `SELECT id, user_id, phone_number, otp_hash, purpose, expires_at, attempts, verified_at, invalidated_at, created_at
     FROM otp_verifications
     WHERE user_id = ?
       AND phone_number = ?
       AND purpose = 'REGISTRATION'
     ORDER BY id DESC
     LIMIT 1${lockClause}`,
    [userId, phoneNumber],
  );

  if (!rows.length) {
    return null;
  }

  return toOtpRecord(rows[0]);
};

export const countRecentRegistrationOtpRequests = async (
  userId: number,
  since: Date,
  connection: PoolConnection,
): Promise<number> => {
  const [rows] = await connection.query<Array<RowDataPacket & { total: number }>>(
    `SELECT COUNT(*) AS total
     FROM otp_verifications
     WHERE user_id = ?
       AND purpose = 'REGISTRATION'
       AND created_at >= ?`,
    [userId, since],
  );

  return Number(rows[0]?.total ?? 0);
};

export const markRegistrationOtpAttempt = async (
  otpId: number,
  shouldInvalidate: boolean,
  connection: PoolConnection,
): Promise<void> => {
  await connection.execute<ResultSetHeader>(
    `UPDATE otp_verifications
     SET attempts = attempts + 1,
         invalidated_at = CASE WHEN ? THEN NOW() ELSE invalidated_at END
     WHERE id = ?`,
    [shouldInvalidate ? 1 : 0, otpId],
  );
};

export const markRegistrationOtpVerified = async (
  otpId: number,
  connection: PoolConnection,
): Promise<boolean> => {
  const [result] = await connection.execute<ResultSetHeader>(
    `UPDATE otp_verifications
     SET verified_at = NOW(),
         invalidated_at = NOW()
     WHERE id = ?
       AND verified_at IS NULL
       AND invalidated_at IS NULL`,
    [otpId],
  );

  return result.affectedRows === 1;
};

export const activateUserPhone = async (
  userId: number,
  connection: PoolConnection,
): Promise<void> => {
  await connection.execute<ResultSetHeader>(
    `UPDATE users
     SET phone_verified_at = COALESCE(phone_verified_at, NOW()),
         status = 'ACTIVE'
     WHERE id = ?`,
    [userId],
  );
};

export const backfillPhoneVerificationForActiveUser = async (
  userId: number,
  connection: PoolConnection,
): Promise<void> => {
  await connection.execute<ResultSetHeader>(
    `UPDATE users
     SET phone_verified_at = COALESCE(phone_verified_at, NOW())
     WHERE id = ?
       AND status = 'ACTIVE'`,
    [userId],
  );
};
