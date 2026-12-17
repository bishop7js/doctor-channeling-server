import { Router } from 'express';

import { registerController, verifyRegistrationOtpController } from '../controllers/auth.controller';
import { asyncHandler } from '../utils/async-handler';

export const authRouter = Router();

authRouter.post('/auth/register', asyncHandler(registerController));
authRouter.post('/auth/verify-registration-otp', asyncHandler(verifyRegistrationOtpController));
