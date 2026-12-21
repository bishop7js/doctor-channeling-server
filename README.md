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

## SMS Provider Setup (Twilio)

Required env vars for real SMS mode:
- `SMS_PROVIDER=twilio`
- `SMS_TWILIO_ACCOUNT_SID`
- `SMS_TWILIO_AUTH_TOKEN`
- `SMS_TWILIO_FROM_NUMBER` or `SMS_TWILIO_MESSAGING_SERVICE_SID`

Development-safe mode:
- `SMS_PROVIDER=development`
