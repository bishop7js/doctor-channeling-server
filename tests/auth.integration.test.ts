import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test, { before } from 'node:test';
import type { Express } from 'express';
import type { Pool } from 'mysql2/promise';

import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.ALLOW_DEV_OTP_RESPONSE = 'true';
process.env.OTP_HMAC_SECRET = process.env.OTP_HMAC_SECRET ?? 'test-otp-secret';

let app: Express;
let getDbPool: () => Pool;
let regenerateRegistrationOtpForTesting: (
  params: { userId: number; phoneNumber: string },
) => Promise<{ otp: string; expiresInSeconds: number }>;

before(async () => {
  ({ app } = await import('../src/app'));
  ({ getDbPool } = await import('../src/config/database'));
  ({ regenerateRegistrationOtpForTesting } = await import('../src/services/auth.service'));
});

type RegisterResult = {
  userId: number;
  username: string;
  phoneNumber: string;
  role: 'PATIENT' | 'DOCTOR';
  status: 'PENDING_VERIFICATION';
  otpExpiresInSeconds: number;
  devOtp?: string;
};

const createUniqueUsername = (prefix: string): string => `${prefix}_${randomUUID().replace(/-/g, '').slice(0, 10)}`;
const createUniquePhone = (): string => `+1415${Math.floor(Math.random() * 9000000 + 1000000)}`;

const register = async (input?: Partial<{ username: string; phoneNumber: string; password: string; role: string }>) => {
  const payload = {
    username: input?.username ?? createUniqueUsername('user'),
    phoneNumber: input?.phoneNumber ?? createUniquePhone(),
    password: input?.password ?? 'Passw0rd!234',
    role: input?.role ?? 'PATIENT',
  };

  const response = await request(app)
    .post('/api/v1/auth/register')
    .send(payload);

  return { payload, response };
};

test('successful registration', async () => {
  const { response } = await register({ role: 'DOCTOR' });

  assert.equal(response.status, 201);
  assert.equal(response.body.success, true);

  const data = response.body.data as RegisterResult;
  assert.equal(data.status, 'PENDING_VERIFICATION');
  assert.equal(data.role, 'DOCTOR');
  assert.match(data.phoneNumber, /^\+/);
  assert.equal(typeof data.devOtp, 'string');
  assert.equal(data.devOtp?.length, 6);
});

test('duplicate username is rejected', async () => {
  const username = createUniqueUsername('dupname');
  const first = await register({ username, role: 'PATIENT' });
  assert.equal(first.response.status, 201);

  const second = await register({ username: username.toUpperCase(), phoneNumber: createUniquePhone(), role: 'DOCTOR' });
  assert.equal(second.response.status, 409);
  assert.equal(second.response.body.error.code, 'USERNAME_ALREADY_EXISTS');
});

test('duplicate phone number is rejected', async () => {
  const phoneNumber = createUniquePhone();
  const first = await register({ phoneNumber });
  assert.equal(first.response.status, 201);

  const second = await register({ username: createUniqueUsername('dup_phone'), phoneNumber });
  assert.equal(second.response.status, 409);
  assert.equal(second.response.body.error.code, 'PHONE_NUMBER_ALREADY_EXISTS');
});

test('invalid role is rejected', async () => {
  const { response } = await register({ role: 'NURSE' });

  assert.equal(response.status, 400);
  assert.equal(response.body.error.code, 'INVALID_ROLE');
});

test('ADMIN registration is rejected', async () => {
  const { response } = await register({ role: 'ADMIN' });

  assert.equal(response.status, 403);
  assert.equal(response.body.error.code, 'ROLE_NOT_ALLOWED');
});

test('successful OTP verification', async () => {
  const { response } = await register();
  const data = response.body.data as RegisterResult;

  const verifyResponse = await request(app)
    .post('/api/v1/auth/verify-registration-otp')
    .send({
      phoneNumber: data.phoneNumber,
      otp: data.devOtp,
    });

  assert.equal(verifyResponse.status, 200);
  assert.equal(verifyResponse.body.success, true);
  assert.equal(verifyResponse.body.data.status, 'ACTIVE');
});

test('incorrect OTP is rejected', async () => {
  const { response } = await register();
  const data = response.body.data as RegisterResult;

  const verifyResponse = await request(app)
    .post('/api/v1/auth/verify-registration-otp')
    .send({
      phoneNumber: data.phoneNumber,
      otp: '000000',
    });

  assert.equal(verifyResponse.status, 400);
  assert.equal(verifyResponse.body.error.code, 'OTP_INVALID');
});

test('expired OTP is rejected', async () => {
  const { response } = await register();
  const data = response.body.data as RegisterResult;
  const db = getDbPool();

  await db.query('UPDATE otp_verifications SET expires_at = DATE_SUB(NOW(), INTERVAL 1 MINUTE) WHERE user_id = ?', [
    data.userId,
  ]);

  const verifyResponse = await request(app)
    .post('/api/v1/auth/verify-registration-otp')
    .send({
      phoneNumber: data.phoneNumber,
      otp: data.devOtp,
    });

  assert.equal(verifyResponse.status, 400);
  assert.equal(verifyResponse.body.error.code, 'OTP_EXPIRED');
});

test('reused OTP is rejected', async () => {
  const { response } = await register();
  const data = response.body.data as RegisterResult;

  const first = await request(app)
    .post('/api/v1/auth/verify-registration-otp')
    .send({ phoneNumber: data.phoneNumber, otp: data.devOtp });

  assert.equal(first.status, 200);

  const second = await request(app)
    .post('/api/v1/auth/verify-registration-otp')
    .send({ phoneNumber: data.phoneNumber, otp: data.devOtp });

  assert.equal(second.status, 400);
  assert.equal(second.body.error.code, 'OTP_ALREADY_USED');
});

test('maximum verification attempts are enforced', async () => {
  const { response } = await register();
  const data = response.body.data as RegisterResult;

  for (let i = 0; i < 4; i += 1) {
    const failed = await request(app)
      .post('/api/v1/auth/verify-registration-otp')
      .send({ phoneNumber: data.phoneNumber, otp: '999999' });

    assert.equal(failed.status, 400);
    assert.equal(failed.body.error.code, 'OTP_INVALID');
  }

  const fifth = await request(app)
    .post('/api/v1/auth/verify-registration-otp')
    .send({ phoneNumber: data.phoneNumber, otp: '999999' });

  assert.equal(fifth.status, 400);
  assert.equal(fifth.body.error.code, 'OTP_ATTEMPTS_EXCEEDED');

  const sixth = await request(app)
    .post('/api/v1/auth/verify-registration-otp')
    .send({ phoneNumber: data.phoneNumber, otp: data.devOtp });

  assert.equal(sixth.status, 400);
  assert.equal(sixth.body.error.code, 'OTP_INVALIDATED');
});

test('multiple OTP generation invalidates previous OTP', async () => {
  const { response } = await register();
  const data = response.body.data as RegisterResult;

  const secondOtp = await regenerateRegistrationOtpForTesting({
    userId: data.userId,
    phoneNumber: data.phoneNumber,
  });

  const oldOtpTry = await request(app)
    .post('/api/v1/auth/verify-registration-otp')
    .send({ phoneNumber: data.phoneNumber, otp: data.devOtp });

  assert.equal(oldOtpTry.status, 400);
  assert.equal(oldOtpTry.body.error.code, 'OTP_INVALIDATED');

  const newOtpTry = await request(app)
    .post('/api/v1/auth/verify-registration-otp')
    .send({ phoneNumber: data.phoneNumber, otp: secondOtp.otp });

  assert.equal(newOtpTry.status, 200);
});

test('concurrent OTP verification allows one-time success only', async () => {
  const { response } = await register();
  const data = response.body.data as RegisterResult;

  const [first, second] = await Promise.all([
    request(app)
      .post('/api/v1/auth/verify-registration-otp')
      .send({ phoneNumber: data.phoneNumber, otp: data.devOtp }),
    request(app)
      .post('/api/v1/auth/verify-registration-otp')
      .send({ phoneNumber: data.phoneNumber, otp: data.devOtp }),
  ]);

  const statuses = [first.status, second.status].sort();
  assert.deepEqual(statuses, [400, 200]);

  const errorResponse = first.status === 400 ? first : second;
  assert.match(errorResponse.body.error.code, /OTP_ALREADY_USED|OTP_INVALIDATED/);
});
