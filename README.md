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
