# PickDoctor Server

Initial Node.js + Express + TypeScript backend for PickDoctor.

## Setup

1. Copy environment template:
   - `cp .env.example .env`
2. Install dependencies:
   - `npm install`

## Development Commands

- Start development server (auto-restart):
  - `npm run dev`
- Type-check only:
  - `npm run typecheck`
- Build TypeScript:
  - `npm run build`
- Start built server:
  - `npm run start`

## API Base Path

- `/api/v1`

## Initial Endpoints

- `GET /api/v1/health`
- `GET /api/v1/health/database`

## Auth OTP Endpoints

- `POST /api/v1/auth/register`
- `POST /api/v1/auth/verify-registration-otp`
- `POST /api/v1/auth/resend-registration-otp`

## Doctor Registration Profile Payload

For `role=DOCTOR`, registration must include `doctorProfile`:

```json
{
  "username": "doctor_name",
  "phoneNumber": "+94764554578",
  "password": "password",
  "role": "DOCTOR",
  "doctorProfile": {
    "experienceYears": 8,
    "qualifications": "MBBS, MD",
    "homeVisitAvailable": true
  }
}
```

Validation notes:
- `doctorProfile` is required for `DOCTOR` and rejected for `PATIENT`.
- `experienceYears` must be a non-negative integer (`0..80`).
- `qualifications` must be `2..500` chars.

## Database Migration

Primary migration file:
- `database/migrations/20261222_add_doctor_profiles.sql`

Optional compatibility migration (only for older schemas that still have `doctor_type`):
- `database/migrations/20261224_remove_doctor_type_from_doctor_profiles.sql`

Apply migration manually in MySQL:
- Run the `UP` section from `20261222_add_doctor_profiles.sql`.
- Run `20261224_remove_doctor_type_from_doctor_profiles.sql` only if your schema still contains `doctor_profiles.doctor_type`.

Rollback migration manually:
- Run the `DOWN` section statements from the migration file.

## SMS Provider Setup (Twilio)

Required env vars for real SMS mode:
- `SMS_PROVIDER=twilio`
- `SMS_TWILIO_ACCOUNT_SID`
- `SMS_TWILIO_AUTH_TOKEN`
- `SMS_TWILIO_FROM_NUMBER` or `SMS_TWILIO_MESSAGING_SERVICE_SID`

Development-safe mode:
- `SMS_PROVIDER=development`
