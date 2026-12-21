import { Router } from 'express';

import {
	loginController,
	registerController,
	resendRegistrationOtpController,
	verifyRegistrationOtpController,
} from '../controllers/auth.controller';
import { asyncHandler } from '../utils/async-handler';

export const authRouter = Router();

authRouter.post('/auth/login', asyncHandler(loginController));
authRouter.post('/auth/register', asyncHandler(registerController));
authRouter.post('/auth/verify-registration-otp', asyncHandler(verifyRegistrationOtpController));
authRouter.post('/auth/resend-registration-otp', asyncHandler(resendRegistrationOtpController));
