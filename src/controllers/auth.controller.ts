import { Request, Response } from 'express';

import type { ApiErrorResponse, ApiSuccessResponse } from '../types/api';
import type {
  LoginRequestBody,
  LoginResponseData,
  ResendRegistrationOtpRequestBody,
  ResendRegistrationOtpResponseData,
  RegisterRequestBody,
  RegisterResponseData,
  VerifyRegistrationOtpRequestBody,
  VerifyRegistrationOtpResponseData,
} from '../types/auth';
import { loginUser, registerUser, resendRegistrationOtp, verifyRegistrationOtp } from '../services/auth.service';

export const loginController = async (
  req: Request<unknown, unknown, LoginRequestBody>,
  res: Response<ApiSuccessResponse<LoginResponseData> | ApiErrorResponse>,
): Promise<void> => {
  const data = await loginUser(req.body);

  res.status(200).json({
    success: true,
    data,
  });
};

export const registerController = async (
  req: Request<unknown, unknown, RegisterRequestBody>,
  res: Response<ApiSuccessResponse<RegisterResponseData> | ApiErrorResponse>,
): Promise<void> => {
  const data = await registerUser(req.body);

  res.status(201).json({
    success: true,
    data,
  });
};

export const verifyRegistrationOtpController = async (
  req: Request<unknown, unknown, VerifyRegistrationOtpRequestBody>,
  res: Response<ApiSuccessResponse<VerifyRegistrationOtpResponseData> | ApiErrorResponse>,
): Promise<void> => {
  const data = await verifyRegistrationOtp(req.body);

  res.status(200).json({
    success: true,
    data,
  });
};

export const resendRegistrationOtpController = async (
  req: Request<unknown, unknown, ResendRegistrationOtpRequestBody>,
  res: Response<ApiSuccessResponse<ResendRegistrationOtpResponseData> | ApiErrorResponse>,
): Promise<void> => {
  const data = await resendRegistrationOtp(req.body);

  res.status(200).json({
    success: true,
    data,
  });
};
